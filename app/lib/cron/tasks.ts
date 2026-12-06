import { prisma } from "@/lib/prisma";
import { PAST_DUE_GRACE_DAYS } from "@/lib/billing/status";
import { resolveTimezone, toDateKey } from "@/lib/time/zoned";
import { notifyAppointment, notifyMembershipEnding } from "@/lib/notifications/appointments";

// Días antes del vencimiento en que se avisa al dueño
export const MEMBERSHIP_NOTICE_DAYS = 3;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Citas confirmadas que empezaron hace más de una hora pasan a COMPLETED
export async function completePastAppointments(now = new Date()) {
    const updated = await prisma.appointment.updateMany({
        where: {
            status: "CONFIRMED",
            date: {
                lt: new Date(now.getTime() - HOUR_MS),
            },
        },
        data: {
            status: "COMPLETED",
        },
    });

    return { completed: updated.count };
}

// Citas que nadie confirmó y cuya hora ya pasó se cancelan para que no queden pendientes para siempre
export async function expireUnconfirmedAppointments(now = new Date()) {
    const updated = await prisma.appointment.updateMany({
        where: {
            status: "PENDING",
            date: {
                lt: now,
            },
        },
        data: {
            status: "CANCELLED",
            cancelledBy: "SYSTEM",
        },
    });

    return { expired: updated.count };
}

// Vencimiento de suscripciones, manuales y con cobro automático (un cobro aprobado extiende el periodo antes de vencer):
// ACTIVE o en prueba con periodo vencido -> PAST_DUE; PAST_DUE vencido hace más de la gracia -> SUSPENDED.
// Con Mercado Pago se esperan unos días más antes de PAST_DUE: el cobro y su aviso pueden tardar.
export const AUTO_BILLING_DELAY_DAYS = 2;

export async function updateExpiredSubscriptions(now = new Date()) {
    const graceLimit = new Date(now.getTime() - PAST_DUE_GRACE_DAYS * DAY_MS);
    const autoBillingLimit = new Date(now.getTime() - AUTO_BILLING_DELAY_DAYS * DAY_MS);

    // Primero suspender, para que un ACTIVE recién vencido pase por PAST_DUE antes de suspenderse
    const suspended = await prisma.businessSubscription.updateMany({
        where: {
            billingStatus: "PAST_DUE",
            currentPeriodEnd: { lt: graceLimit },
        },
        data: {
            billingStatus: "SUSPENDED",
        },
    });

    const pastDue = await prisma.businessSubscription.updateMany({
        where: {
            billingStatus: { in: ["ACTIVE", "TRIALING"] },
            OR: [
                { provider: { not: "MERCADO_PAGO" }, currentPeriodEnd: { lt: now } },
                { provider: "MERCADO_PAGO", currentPeriodEnd: { lt: autoBillingLimit } },
            ],
        },
        data: {
            billingStatus: "PAST_DUE",
        },
    });

    return { pastDue: pastDue.count, suspended: suspended.count };
}

// Recordatorio push a los clientes con cita confirmada hoy (día de la zona de la barbería).
// Se marca antes de enviar: si el cron se repite, nadie recibe el aviso dos veces.
export async function sendDayReminders(now = new Date()) {
    const candidates = await prisma.appointment.findMany({
        where: {
            status: "CONFIRMED",
            userId: { not: null },
            reminderSentAt: null,
            date: { gt: now, lt: new Date(now.getTime() + DAY_MS) },
        },
        select: { id: true, date: true, business: { select: { timezone: true } } },
    });

    const today = candidates.filter((a) => {
        const timezone = resolveTimezone(a.business.timezone);
        return toDateKey(a.date, timezone) === toDateKey(now, timezone);
    });

    if (today.length === 0) return { reminded: 0, sent: 0 };

    await prisma.appointment.updateMany({
        where: { id: { in: today.map((a) => a.id) }, reminderSentAt: null },
        data: { reminderSentAt: now },
    });

    let sent = 0;
    for (const appointment of today) {
        sent += (await notifyAppointment(appointment.id, "reminder")).sent;
    }

    return { reminded: today.length, sent };
}

// Membresías activas o en prueba que vencen en los próximos días: un aviso por periodo.
// Se marca antes de enviar, igual que el recordatorio, para que un cron repetido no duplique.
export async function sendMembershipEndingNotices(now = new Date()) {
    const candidates = await prisma.businessSubscription.findMany({
        where: {
            billingStatus: { in: ["ACTIVE", "TRIALING"] },
            currentPeriodEnd: { gt: now, lte: new Date(now.getTime() + MEMBERSHIP_NOTICE_DAYS * DAY_MS) },
            business: { active: true },
            // Con renovación automática el cobro llega solo: no se avisa que vence
            NOT: { provider: "MERCADO_PAGO", providerStatus: "authorized" },
        },
        select: { id: true, businessId: true, currentPeriodEnd: true, endingNoticeFor: true },
    });

    let notified = 0;
    let emailed = 0;

    for (const subscription of candidates) {
        const endsAt = subscription.currentPeriodEnd!;
        if (subscription.endingNoticeFor?.getTime() === endsAt.getTime()) continue;

        const claimed = await prisma.businessSubscription.updateMany({
            where: { id: subscription.id, endingNoticeFor: subscription.endingNoticeFor },
            data: { endingNoticeFor: endsAt },
        });
        if (claimed.count !== 1) continue;

        const result = await notifyMembershipEnding(subscription.businessId, endsAt);
        notified++;
        if (result.emailed) emailed++;
    }

    return { notified, emailed };
}

// La bandeja guarda dos meses: lo más viejo ya no le sirve a nadie
export async function purgeOldNotifications(now = new Date()) {
    const { count } = await prisma.notification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 60 * DAY_MS) } } });
    return { purged: count };
}
