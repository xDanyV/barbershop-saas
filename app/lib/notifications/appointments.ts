import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { prisma } from "@/lib/prisma";
import { resolveTimezone } from "@/lib/time/zoned";
import { sendPush, sendPushLater } from "@/lib/push";
import { sendEmail } from "@/lib/email";
import { buildAppointmentEmail, buildMembershipEndingEmail, type CustomerEmailEvent } from "@/lib/notifications/emails";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";

// Qué pasó y a quién se le avisa:
// - al barbero, lo que hace el cliente (reservar, cancelar, cambiar horario) y las reseñas nuevas
// - al cliente, lo que hace la barbería (confirmar, cancelar, cambiar horario) y el recordatorio del día
export type AppointmentEvent =
    | "booked"
    | "requested"
    | "cancelledByCustomer"
    | "rescheduledByCustomer"
    | "confirmed"
    | "cancelledByBusiness"
    | "rescheduledByBusiness"
    | "reminder";

export type NotificationEvent = AppointmentEvent | "newReview" | "barberRequest" | "barberReady" | "barberReadyTeam" | "membershipEnding";

// Datos guardados con cada aviso: el texto se escribe en el idioma de quien lo lee
export type NotificationData = {
    customer: string;
    service: string;
    business: string;
    barber: string;
    date: string;
    timeZone: string;
    rating?: number;
};

const TO_BARBER: AppointmentEvent[] = ["booked", "requested", "cancelledByCustomer", "rescheduledByCustomer"];

// Sin el tipo exacto del JSON: con tantos textos el compilador no termina de inferir las claves
const MESSAGES: Record<"es" | "en", AbstractIntlMessages> = { es, en };

function translator(locale: string) {
    const lang = locale === "en" ? "en" : "es";
    const translate = createTranslator({ locale: lang, messages: MESSAGES[lang], namespace: "Push" }) as unknown as (
        key: string,
        values?: Record<string, string | number>
    ) => string;
    return { lang, t: translate };
}

// Texto de un aviso en un idioma: lo usan el push y la bandeja
export function renderNotification(event: NotificationEvent, data: NotificationData, locale: string) {
    const { lang, t } = translator(locale);
    const dateLocale = lang === "en" ? "en-US" : "es-MX";
    const date = new Date(data.date);
    const values = {
        customer: data.customer || t("someone"),
        service: data.service,
        business: data.business,
        barber: data.barber,
        rating: data.rating ?? 0,
        day: date.toLocaleDateString(dateLocale, { timeZone: data.timeZone, weekday: "short", day: "numeric", month: "short" }),
        time: date.toLocaleTimeString(dateLocale, { timeZone: data.timeZone, hour: "numeric", minute: "2-digit" }),
    };

    return { title: t(`${event}.title`, values), body: t(`${event}.body`, values) };
}

// Guarda el aviso en la bandeja y lo manda como push a sus dispositivos
async function deliver(userId: string, event: NotificationEvent, data: NotificationData, path: string, tag: string) {
    await prisma.notification.create({
        data: { userId, event, data, url: path },
    });

    return sendPush(userId, (locale) => ({
        ...renderNotification(event, data, locale),
        url: `/${locale === "en" ? "en" : "es"}${path}`,
        tag,
    }));
}

async function loadAppointment(appointmentId: string) {
    return prisma.appointment.findUnique({
        where: { id: appointmentId },
        select: {
            date: true,
            userId: true,
            walkInName: true,
            user: { select: { name: true, email: true, locale: true, deletedAt: true, _count: { select: { pushSubscriptions: true } } } },
            service: { select: { name: true } },
            barber: { select: { userId: true, user: { select: { name: true } } } },
            business: { select: { name: true, timezone: true, ownerId: true } },
        },
    });
}

function dataFor(appointment: LoadedAppointment): NotificationData {
    return {
        customer: (appointment.user?.name ?? appointment.walkInName ?? "").split(" ")[0],
        service: appointment.service.name,
        business: appointment.business.name,
        barber: appointment.barber.user.name ?? "",
        date: appointment.date.toISOString(),
        timeZone: resolveTimezone(appointment.business.timezone),
    };
}

// Eventos que también pueden llegar al cliente por correo, y con qué texto
const CUSTOMER_EMAIL: Partial<Record<AppointmentEvent, CustomerEmailEvent>> = {
    booked: "bookedCustomer",
    confirmed: "confirmed",
    cancelledByBusiness: "cancelledByBusiness",
    rescheduledByBusiness: "rescheduledByBusiness",
    reminder: "reminder",
};

type LoadedAppointment = NonNullable<Awaited<ReturnType<typeof loadAppointment>>>;

// El correo es el respaldo del push: solo sale si ningún dispositivo del cliente recibió el aviso.
// Así se cuida el límite gratuito de correos y nadie recibe lo mismo dos veces.
async function emailCustomer(appointment: LoadedAppointment, event: CustomerEmailEvent) {
    const user = appointment.user;
    if (!user || user.deletedAt || !user.email) return { emailed: false };

    const { sent } = await sendEmail(
        buildAppointmentEmail(event, {
            to: user.email,
            name: user.name,
            locale: user.locale,
            service: appointment.service.name,
            business: appointment.business.name,
            barber: appointment.barber.user.name ?? "",
            date: appointment.date,
            timeZone: resolveTimezone(appointment.business.timezone),
        })
    );

    return { emailed: sent };
}

export async function notifyAppointment(appointmentId: string, event: AppointmentEvent) {
    const appointment = await loadAppointment(appointmentId);
    if (!appointment) return { sent: 0, emailed: false };

    const toBarber = TO_BARBER.includes(event);
    const recipient = toBarber ? appointment.barber.userId : appointment.userId;
    const emailEvent = CUSTOMER_EMAIL[event];

    // Citas sin cuenta (agregadas por la barbería) no tienen a quién avisar del lado del cliente
    if (!recipient) return { sent: 0, emailed: false };

    const { sent } = await deliver(
        recipient,
        event,
        dataFor(appointment),
        toBarber ? "/dashboard/barber" : "/dashboard/customer/home",
        `appointment-${appointmentId}`
    );

    // Reserva confirmada al momento: el aviso es para el barbero; el cliente recibe su confirmación
    // por correo si no tiene avisos activos en ningún dispositivo
    if (event === "booked" && emailEvent && appointment.user && appointment.user._count.pushSubscriptions === 0) {
        return { sent, ...(await emailCustomer(appointment, emailEvent)) };
    }

    if (!toBarber && emailEvent && sent === 0) {
        return { sent, ...(await emailCustomer(appointment, emailEvent)) };
    }

    return { sent, emailed: false };
}

// Reseña nueva: le avisa al barbero calificado y, si es otra persona, al dueño
export async function notifyReview(reviewId: string) {
    const review = await prisma.review.findUnique({
        where: { id: reviewId },
        select: { rating: true, appointmentId: true },
    });
    if (!review) return { sent: 0 };

    const appointment = await loadAppointment(review.appointmentId);
    if (!appointment) return { sent: 0 };

    const data = { ...dataFor(appointment), rating: review.rating };
    const recipients = [...new Set([appointment.barber.userId, appointment.business.ownerId])];
    let sent = 0;

    for (const userId of recipients) {
        const path = userId === appointment.business.ownerId ? "/dashboard/admin/my-business?tab=reviews" : "/dashboard/barber/reviews";
        sent += (await deliver(userId, "newReview", data, path, `review-${reviewId}`)).sent;
    }

    return { sent };
}

// Para las rutas: el aviso sale después de responder
export function notifyAppointmentLater(appointmentId: string, event: AppointmentEvent) {
    sendPushLater(() => notifyAppointment(appointmentId, event));
}

export function notifyReviewLater(reviewId: string) {
    sendPushLater(() => notifyReview(reviewId));
}

// ---------- Equipo ----------

// Un barbero se registró con el enlace de invitación: el dueño lo revisa en Equipo
export async function notifyBarberRequest(barberUserId: string) {
    const barber = await prisma.barber.findUnique({
        where: { userId: barberUserId },
        select: { user: { select: { name: true } }, business: { select: { name: true, ownerId: true, timezone: true } } },
    });
    if (!barber) return { sent: 0 };

    const data: NotificationData = {
        customer: "",
        service: "",
        business: barber.business.name,
        barber: barber.user.name ?? "",
        date: new Date().toISOString(),
        timeZone: resolveTimezone(barber.business.timezone),
    };

    return deliver(barber.business.ownerId, "barberRequest", data, "/dashboard/admin/team", `barber-request-${barberUserId}`);
}

// Con servicios y horario el barbero ya aparece para reservar: se le avisa una sola vez (y al dueño)
export async function notifyBarberReadyIfComplete(barberId: string) {
    const barber = await prisma.barber.findUnique({
        where: { id: barberId },
        select: {
            userId: true,
            status: true,
            active: true,
            readyNotifiedAt: true,
            user: { select: { name: true } },
            business: { select: { name: true, ownerId: true, timezone: true } },
            _count: { select: { services: { where: { active: true } }, availability: true } },
        },
    });

    if (!barber || barber.readyNotifiedAt || barber.status !== "APPROVED" || !barber.active) return { sent: 0 };
    if (barber._count.services === 0 || barber._count.availability === 0) return { sent: 0 };

    // Solo quien logra marcarlo envía: dos guardados casi al mismo tiempo no duplican el aviso
    const claimed = await prisma.barber.updateMany({ where: { id: barberId, readyNotifiedAt: null }, data: { readyNotifiedAt: new Date() } });
    if (claimed.count !== 1) return { sent: 0 };

    const data: NotificationData = {
        customer: "",
        service: "",
        business: barber.business.name,
        barber: barber.user.name ?? "",
        date: new Date().toISOString(),
        timeZone: resolveTimezone(barber.business.timezone),
    };

    let sent = (await deliver(barber.userId, "barberReady", data, "/dashboard/barber", `barber-ready-${barberId}`)).sent;
    if (barber.business.ownerId !== barber.userId) {
        sent += (await deliver(barber.business.ownerId, "barberReadyTeam", data, "/dashboard/admin/team", `barber-ready-${barberId}`)).sent;
    }

    return { sent };
}

// ---------- Membresía ----------

// La membresía de la barbería está por vencer: aviso en la app y por correo al dueño.
// Es poco frecuente e importante, así que el correo sale aunque tenga avisos activos.
export async function notifyMembershipEnding(businessId: string, endsAt: Date) {
    const business = await prisma.business.findUnique({
        where: { id: businessId },
        select: { name: true, timezone: true, ownerId: true, owner: { select: { name: true, email: true, locale: true, deletedAt: true } } },
    });
    if (!business) return { sent: 0, emailed: false };

    const timeZone = resolveTimezone(business.timezone);
    const data: NotificationData = { customer: "", service: "", business: business.name, barber: "", date: endsAt.toISOString(), timeZone };
    const path = "/dashboard/admin/my-business?tab=membership";
    const { sent } = await deliver(business.ownerId, "membershipEnding", data, path, `membership-${businessId}`);

    const owner = business.owner;
    if (!owner || owner.deletedAt) return { sent, emailed: false };

    const { sent: emailed } = await sendEmail(
        buildMembershipEndingEmail({ to: owner.email, name: owner.name, locale: owner.locale, business: business.name, endsAt, timeZone })
    );

    return { sent, emailed };
}

export function notifyBarberRequestLater(barberUserId: string) {
    sendPushLater(() => notifyBarberRequest(barberUserId));
}

export function notifyBarberReadyLater(barberId: string) {
    sendPushLater(() => notifyBarberReadyIfComplete(barberId));
}
