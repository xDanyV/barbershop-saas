import { NextRequest, NextResponse } from "next/server";
import { MercadoPagoError, verifyWebhookSignature } from "@/lib/mercadopago";
import { handleAuthorizedPaymentNotice, handlePreapprovalNotice } from "@/lib/services/subscription.service";

// Avisos de Mercado Pago: suscripciones (autorizada, pausada, cancelada) y cobros mensuales.
// Se verifica la firma y luego se consulta el recurso en Mercado Pago: el cuerpo del aviso no se usa como verdad.
// Responder con error hace que Mercado Pago reintente más tarde.
export async function POST(request: NextRequest) {
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });

    const body = (await request.json().catch(() => null)) as { type?: string; data?: { id?: string | number } } | null;
    const params = request.nextUrl.searchParams;
    const type = params.get("type") ?? params.get("topic") ?? body?.type ?? null;
    const dataId = params.get("data.id") ?? params.get("id") ?? (body?.data?.id != null ? String(body.data.id) : null);

    const valid = verifyWebhookSignature({
        signature: request.headers.get("x-signature"),
        requestId: request.headers.get("x-request-id"),
        dataId,
        secret,
    });

    if (!valid) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    if (!dataId || !/^[\w-]{1,64}$/.test(dataId)) return NextResponse.json({ ok: true });

    try {
        if (type === "subscription_preapproval") {
            await handlePreapprovalNotice(dataId);
        } else if (type === "subscription_authorized_payment") {
            await handleAuthorizedPaymentNotice(dataId);
        }
        // Otros avisos (planes, pagos sueltos) no cambian nada aquí

        return NextResponse.json({ ok: true });
    } catch (error) {
        // Recurso inexistente (p. ej. el aviso de prueba del panel): reintentar no lo arregla
        if (error instanceof MercadoPagoError && error.status === 404) return NextResponse.json({ ok: true });
        console.error("Mercado Pago webhook error:", type, dataId, error);
        return NextResponse.json({ error: "Webhook failed" }, { status: 500 });
    }
}
