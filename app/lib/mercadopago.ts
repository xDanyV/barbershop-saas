import { createHmac, timingSafeEqual } from "node:crypto";

// Cliente mínimo de la API de suscripciones de Mercado Pago (preapproval).
// Solo corre en el servidor: usa MERCADOPAGO_ACCESS_TOKEN.

const API_URL = "https://api.mercadopago.com";

export type MercadoPagoPreapproval = {
    id: string;
    status: "pending" | "authorized" | "paused" | "cancelled" | string;
    external_reference?: string | null;
    payer_email?: string | null;
    payment_method_id?: string | null;
    next_payment_date?: string | null;
    auto_recurring?: { transaction_amount?: number; currency_id?: string; start_date?: string } | null;
};

export type MercadoPagoAuthorizedPayment = {
    id: number | string;
    preapproval_id: string;
    external_reference?: string | null;
    status: string;
    transaction_amount: number;
    currency_id?: string;
    date_created?: string;
    debit_date?: string | null;
    payment?: { id: number | string; status: string; status_detail?: string } | null;
};

export class MercadoPagoError extends Error {
    constructor(message: string, public status: number, public details?: unknown) {
        super(message);
        this.name = "MercadoPagoError";
    }
}

export function isMercadoPagoConfigured() {
    return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN && process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY);
}

async function request<T>(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!token) throw new MercadoPagoError("Mercado Pago is not configured", 503);

    const res = await fetch(`${API_URL}${path}`, {
        method: init.method ?? "GET",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
    });

    const text = await res.text();
    let data: unknown = null;
    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }

    if (!res.ok) {
        const message = (data && typeof data === "object" && "message" in data && typeof data.message === "string")
            ? data.message
            : `Mercado Pago responded ${res.status}`;
        throw new MercadoPagoError(message, res.status, data);
    }

    return data as T;
}

// Suscripción mensual sin plan: el monto es el de cada barbería y la tarjeta ya viene tokenizada
export function createPreapproval(params: {
    businessId: string;
    reason: string;
    payerEmail: string;
    cardTokenId: string;
    amountCents: number;
    currency: string;
    startDate: Date | null;
    backUrl: string;
}) {
    return request<MercadoPagoPreapproval>("/preapproval", {
        method: "POST",
        idempotencyKey: `${params.businessId}:${params.cardTokenId}`,
        body: {
            reason: params.reason,
            external_reference: params.businessId,
            payer_email: params.payerEmail,
            card_token_id: params.cardTokenId,
            back_url: params.backUrl,
            status: "authorized",
            auto_recurring: {
                frequency: 1,
                frequency_type: "months",
                transaction_amount: params.amountCents / 100,
                currency_id: params.currency,
                // Sin fecha, Mercado Pago hace el primer cobro de inmediato
                ...(params.startDate ? { start_date: params.startDate.toISOString() } : {}),
            },
        },
    });
}

export function getPreapproval(id: string) {
    return request<MercadoPagoPreapproval>(`/preapproval/${encodeURIComponent(id)}`);
}

export function updatePreapproval(
    id: string,
    body: { status?: "cancelled" | "paused" | "authorized"; card_token_id?: string; auto_recurring?: { transaction_amount: number; currency_id: string } }
) {
    return request<MercadoPagoPreapproval>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body });
}

export function getAuthorizedPayment(id: string) {
    return request<MercadoPagoAuthorizedPayment>(`/authorized_payments/${encodeURIComponent(id)}`);
}

// Últimos 4 dígitos de la tarjeta tokenizada, solo para mostrarlos. Si falla no pasa nada.
export async function getCardTokenLastFour(cardTokenId: string) {
    try {
        const token = await request<{ last_four_digits?: string }>(`/v1/card_tokens/${encodeURIComponent(cardTokenId)}`);
        return typeof token.last_four_digits === "string" && /^\d{4}$/.test(token.last_four_digits) ? token.last_four_digits : null;
    } catch {
        return null;
    }
}

// Firma de los avisos (webhooks): cabecera x-signature "ts=...,v1=..." con HMAC-SHA256 de
// "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" usando la clave secreta del webhook.
// Las partes que no llegan se omiten del texto firmado.
export function verifyWebhookSignature(params: {
    signature: string | null;
    requestId: string | null;
    dataId: string | null;
    secret: string;
}) {
    const { signature, requestId, dataId, secret } = params;
    if (!signature || !secret) return false;

    const parts = Object.fromEntries(
        signature.split(",").map((part) => {
            const [key, ...rest] = part.split("=");
            return [key.trim(), rest.join("=").trim()];
        })
    );
    const ts = parts.ts;
    const v1 = parts.v1;
    if (!ts || !v1 || !/^[0-9a-f]+$/i.test(v1)) return false;

    // Repetir un aviso viejo no hace daño: el webhook vuelve a consultar Mercado Pago y no duplica pagos.
    // Los ids alfanuméricos se firman en minúsculas
    const id = dataId ? dataId.toLowerCase() : null;
    let manifest = "";
    if (id) manifest += `id:${id};`;
    if (requestId) manifest += `request-id:${requestId};`;
    manifest += `ts:${ts};`;

    const expected = createHmac("sha256", secret).update(manifest).digest("hex");
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(v1, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
}

// Cobros de una suscripción, para recuperar los que no llegaron por aviso
export async function searchAuthorizedPayments(preapprovalId: string) {
    const data = await request<{ results?: MercadoPagoAuthorizedPayment[] }>(
        `/authorized_payments/search?preapproval_id=${encodeURIComponent(preapprovalId)}`
    );
    return data.results ?? [];
}
