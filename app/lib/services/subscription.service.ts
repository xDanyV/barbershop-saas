import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { BRAND_NAME } from "@/lib/brand";
import { getSiteUrl } from "@/lib/site";
import { revalidateBusinessPages } from "@/lib/cache/business-pages";
import { recordPayment } from "@/lib/services/billing.service";
import { recordAudit } from "@/lib/services/audit.service";
import { lockKeys } from "@/lib/services/booking.service";
import { resolveTimezone, toDateKey } from "@/lib/time/zoned";
import {
    MercadoPagoError,
    createPreapproval,
    getAuthorizedPayment,
    getCardTokenLastFour,
    getPreapproval,
    isMercadoPagoConfigured,
    searchAuthorizedPayments,
    updatePreapproval,
    type MercadoPagoAuthorizedPayment,
} from "@/lib/mercadopago";

// Cobro automático de la membresía con Mercado Pago (renovación automática).
// La tarjeta es opcional: sin ella el negocio sigue en modo manual y el administrador registra sus pagos.

// La llamada a Mercado Pago ocurre dentro del bloqueo del negocio: dos clics seguidos no crean dos suscripciones
const TX_OPTIONS = { timeout: 30_000, maxWait: 10_000 };

export type AutoBillingState = {
    available: boolean;
    manualOnly: boolean;
    autoRenew: boolean;
    cardBrand: string | null;
    cardLastFour: string | null;
    monthlyPriceCents: number;
    currency: string;
};

export async function getAutoBillingState(businessId: string): Promise<AutoBillingState> {
    const subscription = await prisma.businessSubscription.findUnique({
        where: { businessId },
        select: { provider: true, providerStatus: true, cardBrand: true, cardLastFour: true, manualOnly: true, monthlyPriceCents: true, currency: true },
    });

    const autoRenew = subscription?.provider === "MERCADO_PAGO" && subscription.providerStatus === "authorized";

    return {
        // Sin llaves o con precio cero no hay nada que cobrar con tarjeta
        available: isMercadoPagoConfigured() && (subscription?.monthlyPriceCents ?? 15000) > 0,
        manualOnly: subscription?.manualOnly ?? false,
        autoRenew,
        cardBrand: autoRenew ? subscription?.cardBrand ?? null : null,
        cardLastFour: autoRenew ? subscription?.cardLastFour ?? null : null,
        monthlyPriceCents: subscription?.monthlyPriceCents ?? 15000,
        currency: subscription?.currency ?? "MXN",
    };
}

// Mercado Pago no acepta direcciones locales como regreso
function backUrl() {
    const site = getSiteUrl();
    const base = /localhost|127\.0\.0\.1/.test(site) ? "https://snipo.mx" : site;
    return `${base}/es/dashboard/admin/my-business?tab=membership`;
}

function toAppError(error: unknown): never {
    if (error instanceof MercadoPagoError) {
        console.error("Mercado Pago error:", error.status, error.message, JSON.stringify(error.details));
        // Tarjeta rechazada o datos inválidos: el dueño puede intentar con otra
        if (error.status >= 400 && error.status < 500) throw new AppError("The card could not be authorized", 402, "CARD_REJECTED");
        throw new AppError("Payment provider unavailable", 503, "PAYMENT_PROVIDER_UNAVAILABLE");
    }
    throw error;
}

// Guarda la tarjeta y enciende la renovación automática. Si ya estaba encendida, solo cambia la tarjeta.
// El primer cobro es al terminar la prueba o el periodo pagado; si ya venció, Mercado Pago cobra de inmediato.
export async function startAutoBilling(params: {
    businessId: string;
    userId: string;
    cardTokenId: string;
    payerEmail: string;
    paymentMethodId?: string | null;
}) {
    const { businessId, userId, cardTokenId, payerEmail, paymentMethodId } = params;

    if (!isMercadoPagoConfigured()) throw new AppError("Payment provider unavailable", 503, "PAYMENT_PROVIDER_UNAVAILABLE");

    await prisma.$transaction(async (tx) => {
        await lockKeys(tx, `billing:${businessId}`);

        const business = await tx.business.findUnique({
            where: { id: businessId },
            select: {
                name: true,
                subscription: {
                    select: {
                        billingStatus: true,
                        currentPeriodEnd: true,
                        monthlyPriceCents: true,
                        currency: true,
                        provider: true,
                        providerStatus: true,
                        providerSubscriptionId: true,
                        manualOnly: true,
                    },
                },
            },
        });

        if (!business) throw new AppError("Business not found", 404);
        const subscription = business.subscription;
        if (subscription?.manualOnly) throw new AppError("This business pays manually", 403, "MANUAL_BILLING_ONLY");

        const lastFour = await getCardTokenLastFour(cardTokenId);
        const card = { cardBrand: paymentMethodId?.slice(0, 20) || null, cardLastFour: lastFour };

        // Renovación ya encendida: cambiar de tarjeta en la misma suscripción
        if (subscription?.provider === "MERCADO_PAGO" && subscription.providerStatus === "authorized" && subscription.providerSubscriptionId) {
            await updatePreapproval(subscription.providerSubscriptionId, { card_token_id: cardTokenId }).catch(toAppError);
            await tx.businessSubscription.update({ where: { businessId }, data: card });
            return;
        }

        const now = new Date();
        const status = subscription?.billingStatus ?? "ACTIVE";
        const end = subscription?.currentPeriodEnd ?? null;
        // Mientras siga vigente no se cobra nada; el primer cobro cae al día siguiente de que termine
        const stillValid = (status === "TRIALING" || status === "ACTIVE") && end !== null && end.getTime() > now.getTime() + 60 * 60 * 1000;

        const preapproval = await createPreapproval({
            businessId,
            reason: `${BRAND_NAME} · ${business.name}`.slice(0, 120),
            payerEmail,
            cardTokenId,
            amountCents: subscription?.monthlyPriceCents ?? 15000,
            currency: subscription?.currency ?? "MXN",
            startDate: stillValid ? end : null,
            backUrl: backUrl(),
        }).catch(toAppError);

        const data = {
            provider: "MERCADO_PAGO" as const,
            providerSubscriptionId: preapproval.id,
            providerStatus: preapproval.status,
            ...card,
        };

        await tx.businessSubscription.upsert({
            where: { businessId },
            update: data,
            create: { businessId, ...data },
        });

        await recordAudit(tx, {
            actorId: userId,
            action: "auto_billing_started",
            targetType: "business",
            targetId: businessId,
            targetLabel: business.name,
        });
    }, TX_OPTIONS);

    return getAutoBillingState(businessId);
}

// Apaga la renovación automática: no hay más cobros y la membresía dura hasta el fin del periodo pagado
export async function cancelAutoBilling(businessId: string, actorId: string) {
    await prisma.$transaction(async (tx) => {
        await lockKeys(tx, `billing:${businessId}`);

        const subscription = await tx.businessSubscription.findUnique({
            where: { businessId },
            select: { provider: true, providerSubscriptionId: true, business: { select: { name: true } } },
        });

        if (!subscription || subscription.provider !== "MERCADO_PAGO" || !subscription.providerSubscriptionId) return;

        try {
            await updatePreapproval(subscription.providerSubscriptionId, { status: "cancelled" });
        } catch (error) {
            // Ya cancelada o inexistente en Mercado Pago: igual se apaga aquí
            if (!(error instanceof MercadoPagoError) || error.status >= 500) toAppError(error);
        }

        await tx.businessSubscription.update({
            where: { businessId },
            data: { provider: "MANUAL", providerStatus: "cancelled" },
        });

        await recordAudit(tx, {
            actorId,
            action: "auto_billing_canceled",
            targetType: "business",
            targetId: businessId,
            targetLabel: subscription.business.name,
        });
    }, TX_OPTIONS);

    return getAutoBillingState(businessId);
}

// El administrador cambió el precio: los próximos cobros usan el nuevo monto
export async function syncAutoBillingAmount(businessId: string) {
    const subscription = await prisma.businessSubscription.findUnique({
        where: { businessId },
        select: { provider: true, providerStatus: true, providerSubscriptionId: true, monthlyPriceCents: true, currency: true },
    });

    if (subscription?.provider !== "MERCADO_PAGO" || subscription.providerStatus !== "authorized" || !subscription.providerSubscriptionId) return;

    await updatePreapproval(subscription.providerSubscriptionId, {
        auto_recurring: { transaction_amount: subscription.monthlyPriceCents / 100, currency_id: subscription.currency },
    }).catch(toAppError);
}

// Aviso de Mercado Pago de que cambió una suscripción (autorizada, pausada o cancelada)
export async function handlePreapprovalNotice(preapprovalId: string) {
    const preapproval = await getPreapproval(preapprovalId);

    const subscription = await prisma.businessSubscription.findFirst({
        where: { providerSubscriptionId: preapproval.id },
        select: { businessId: true, provider: true },
    });

    // Una suscripción vieja (ya reemplazada) no cambia nada
    if (!subscription) return { ignored: true };

    const cancelled = preapproval.status === "cancelled";

    await prisma.businessSubscription.update({
        where: { businessId: subscription.businessId },
        data: cancelled
            ? { provider: "MANUAL", providerStatus: "cancelled" }
            : { provider: "MERCADO_PAGO", providerStatus: preapproval.status },
    });

    return { ignored: false };
}

// Aviso de un cobro mensual. Solo un cobro aprobado extiende la membresía, una sola vez por pago.
export async function handleAuthorizedPaymentNotice(authorizedPaymentId: string) {
    const charge = await getAuthorizedPayment(authorizedPaymentId);

    const subscription = await prisma.businessSubscription.findFirst({
        where: { providerSubscriptionId: charge.preapproval_id },
        select: { businessId: true, business: { select: { timezone: true } } },
    });

    if (!subscription) {
        console.error("Mercado Pago payment for unknown subscription:", charge.preapproval_id);
        return { recorded: false };
    }

    const recorded = await recordApprovedCharge(charge, subscription);
    if (recorded) await revalidateBusinessPages(subscription.businessId);

    return { recorded };
}

// Respaldo del aviso: busca en Mercado Pago los cobros aprobados de la suscripción y guarda los que falten.
// Repetirlo no duplica nada (cada pago se guarda una vez por su id).
export async function reconcileAutoBilling(businessId: string) {
    const subscription = await prisma.businessSubscription.findUnique({
        where: { businessId },
        select: { businessId: true, provider: true, providerSubscriptionId: true, business: { select: { timezone: true } } },
    });

    if (subscription?.provider !== "MERCADO_PAGO" || !subscription.providerSubscriptionId) return 0;

    const charges = await searchAuthorizedPayments(subscription.providerSubscriptionId);
    let recorded = 0;

    // Del más viejo al más nuevo, para que cada cobro extienda el periodo en orden
    const ordered = [...charges].sort((a, b) => String(a.date_created ?? "").localeCompare(String(b.date_created ?? "")));
    for (const charge of ordered) {
        if (await recordApprovedCharge(charge, subscription)) recorded++;
    }

    if (recorded) await revalidateBusinessPages(businessId);
    return recorded;
}

// Membresías con cobro automático cuyo periodo ya terminó o termina en un día: es cuando debe haber un cobro
export async function reconcileDueAutoBilling(now = new Date()) {
    const due = await prisma.businessSubscription.findMany({
        where: {
            provider: "MERCADO_PAGO",
            providerSubscriptionId: { not: null },
            currentPeriodEnd: { lt: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
        },
        select: { businessId: true },
    });

    let recorded = 0;
    for (const { businessId } of due) {
        try {
            recorded += await reconcileAutoBilling(businessId);
        } catch (error) {
            console.error("Reconcile auto billing error:", businessId, error);
        }
    }

    return { checked: due.length, recorded };
}

async function recordApprovedCharge(
    charge: MercadoPagoAuthorizedPayment,
    subscription: { businessId: string; business: { timezone: string | null } }
) {
    const payment = charge.payment;
    if (!payment || payment.status !== "approved") return false;

    const timezone = resolveTimezone(subscription.business.timezone);
    const recorded = await recordPayment({
        businessId: subscription.businessId,
        recordedById: null,
        amountCents: Math.round(charge.transaction_amount * 100),
        method: "CARD",
        months: 1,
        paidAt: toDateKey(new Date(), timezone),
        providerPaymentId: String(payment.id),
    });

    return Boolean(recorded);
}
