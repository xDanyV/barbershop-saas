import type { PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { computePaidPeriod } from "@/lib/billing/periods";
import { AppError } from "@/lib/errors";
import { recordAudit } from "@/lib/services/audit.service";
import { lockKeys } from "@/lib/services/booking.service";
import { resolveTimezone, toDateKey, zonedToUtc } from "@/lib/time/zoned";

export const paymentSelect = {
    id: true,
    amountCents: true,
    currency: true,
    method: true,
    months: true,
    paidAt: true,
    periodStart: true,
    periodEnd: true,
    note: true,
    providerPaymentId: true,
    voidedAt: true,
    createdAt: true,
} as const;

// Registra un pago y extiende la membresía: lo captura el administrador o llega cobrado de Mercado Pago
// (sin recordedById y con providerPaymentId). Devuelve null si ese pago de Mercado Pago ya estaba guardado.
export async function recordPayment(data: {
    businessId: string;
    recordedById: string | null;
    amountCents: number;
    method: PaymentMethod;
    months: number;
    paidAt: string;
    note?: string | null;
    providerPaymentId?: string | null;
}) {
    const { businessId, recordedById, amountCents, method, months, paidAt, note, providerPaymentId } = data;

    const payment = await prisma.$transaction(async (tx) => {
        await lockKeys(tx, `billing:${businessId}`);

        if (providerPaymentId) {
            const existing = await tx.businessPayment.findUnique({ where: { providerPaymentId }, select: { id: true } });
            if (existing) return null;
        }

        const business = await tx.business.findUnique({
            where: { id: businessId },
            select: { name: true, timezone: true, subscription: { select: { billingStatus: true, currentPeriodEnd: true } } },
        });

        if (!business) {
            throw new AppError("Business not found", 404);
        }

        const timezone = resolveTimezone(business.timezone);
        const now = new Date();

        if (paidAt > toDateKey(now, timezone)) {
            throw new AppError("The payment date cannot be in the future");
        }

        const previousStatus = business.subscription?.billingStatus ?? "PENDING_PAYMENT";
        const previousPeriodEnd = business.subscription?.currentPeriodEnd ?? null;
        const { periodStart, periodEnd } = computePaidPeriod({
            status: previousStatus,
            currentPeriodEnd: previousPeriodEnd,
            months,
            now,
            timezone,
        });

        const renewal = {
            billingStatus: "ACTIVE" as const,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            canceledAt: null,
        };

        await tx.businessSubscription.upsert({
            where: { businessId },
            update: renewal,
            create: { businessId, ...renewal },
        });

        await recordAudit(tx, {
            actorId: recordedById,
            action: "payment_recorded",
            targetType: "business",
            targetId: businessId,
            targetLabel: business.name,
            metadata: providerPaymentId ? { amountCents, months, provider: "MERCADO_PAGO" } : { amountCents, months },
        });

        return tx.businessPayment.create({
            data: {
                businessId,
                recordedById,
                amountCents,
                method,
                months,
                paidAt: zonedToUtc(paidAt, "12:00", timezone),
                periodStart,
                periodEnd,
                note: note || null,
                providerPaymentId: providerPaymentId || null,
                previousPeriodEnd,
                previousStatus,
            },
            select: paymentSelect,
        });
    });

    return payment;
}

// Corrige un pago capturado por error. Solo el último, para poder dejar la membresía como estaba.
export async function voidLatestPayment(businessId: string, actorId: string) {
    return prisma.$transaction(async (tx) => {
        await lockKeys(tx, `billing:${businessId}`);

        const latest = await tx.businessPayment.findFirst({
            where: { businessId, voidedAt: null },
            orderBy: { createdAt: "desc" },
        });

        if (!latest) {
            throw new AppError("There is no payment to void", 404);
        }

        const subscription = await tx.businessSubscription.findUnique({
            where: { businessId },
            select: { currentPeriodEnd: true },
        });

        // Si alguien ajustó la fecha a mano después del pago, restaurarla pisaría ese cambio
        if (subscription?.currentPeriodEnd?.getTime() !== latest.periodEnd.getTime()) {
            throw new AppError("The membership changed after this payment", 409);
        }

        await tx.businessSubscription.update({
            where: { businessId },
            data: {
                billingStatus: latest.previousStatus,
                currentPeriodEnd: latest.previousPeriodEnd,
                canceledAt: latest.previousStatus === "CANCELED" ? new Date() : null,
            },
        });

        const business = await tx.business.findUnique({ where: { id: businessId }, select: { name: true } });

        await recordAudit(tx, {
            actorId,
            action: "payment_voided",
            targetType: "business",
            targetId: businessId,
            targetLabel: business?.name,
            metadata: { amountCents: latest.amountCents, months: latest.months },
        });

        return tx.businessPayment.update({
            where: { id: latest.id },
            data: { voidedAt: new Date() },
            select: paymentSelect,
        });
    });
}

export async function getBusinessPayments(businessId: string, options?: { includeVoided?: boolean }) {
    return prisma.businessPayment.findMany({
        where: { businessId, ...(options?.includeVoided ? {} : { voidedAt: null }) },
        orderBy: { createdAt: "desc" },
        select: paymentSelect,
    });
}
