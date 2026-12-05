import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { RESET_EMAIL_HOURS, createPasswordResetToken, resetLinkPath } from "@/lib/auth/password-reset";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";

// Textos de los correos en el idioma de cada persona (namespace "Email" de messages/*.json)

const MESSAGES: Record<"es" | "en", AbstractIntlMessages> = { es, en };

export function emailLang(locale: string | null | undefined): "es" | "en" {
    return locale === "en" ? "en" : "es";
}

function translator(locale: string) {
    const lang = emailLang(locale);
    return createTranslator({ locale: lang, messages: MESSAGES[lang], namespace: "Email" }) as unknown as (
        key: string,
        values?: Record<string, string | number>
    ) => string;
}

function greeting(t: ReturnType<typeof translator>, name: string | null | undefined) {
    const first = name?.trim().split(" ")[0];
    return first ? t("hello", { name: first }) : t("helloNoName");
}

export function formatWhen(date: Date, timeZone: string, locale: string) {
    const dateLocale = emailLang(locale) === "en" ? "en-US" : "es-MX";
    return {
        day: date.toLocaleDateString(dateLocale, { timeZone, weekday: "long", day: "numeric", month: "long" }),
        time: date.toLocaleTimeString(dateLocale, { timeZone, hour: "numeric", minute: "2-digit" }),
    };
}

// ---------- Contraseña ----------

// Siempre responde igual, exista o no la cuenta: así nadie averigua qué correos están registrados
export async function sendPasswordResetEmail(email: string, locale: string) {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, name: true, email: true, deletedAt: true, isBanned: true },
    });
    if (!user || user.deletedAt || user.isBanned) return { sent: false };

    const lang = emailLang(locale);
    const t = translator(lang);
    const { token } = await createPasswordResetToken(user.id, null, RESET_EMAIL_HOURS);

    return sendEmail({
        to: user.email,
        subject: t("reset.subject"),
        paragraphs: [greeting(t, user.name), t("reset.text", { hours: RESET_EMAIL_HOURS })],
        action: { label: t("reset.action"), url: resetLinkPath(lang, token) },
        note: t("reset.note"),
        footer: t("footer"),
    });
}

// ---------- Citas ----------

export type CustomerEmailEvent = "bookedCustomer" | "confirmed" | "cancelledByBusiness" | "rescheduledByBusiness" | "reminder";

export type AppointmentEmailData = {
    to: string;
    name: string | null;
    locale: string;
    service: string;
    business: string;
    barber: string;
    date: Date;
    timeZone: string;
};

export function buildAppointmentEmail(event: CustomerEmailEvent, data: AppointmentEmailData) {
    const lang = emailLang(data.locale);
    const t = translator(lang);
    const values = { service: data.service, business: data.business, barber: data.barber, ...formatWhen(data.date, data.timeZone, lang) };

    return {
        to: data.to,
        subject: t(`appointment.${event}.subject`, values),
        paragraphs: [greeting(t, data.name), t(`appointment.${event}.text`, values)],
        action: { label: t("appointment.action"), url: `/${lang}/dashboard/customer/home` },
        footer: t("footer"),
    };
}

// ---------- Membresía ----------

export function buildMembershipEndingEmail(data: { to: string; name: string | null; locale: string; business: string; endsAt: Date; timeZone: string }) {
    const lang = emailLang(data.locale);
    const t = translator(lang);
    const { day } = formatWhen(data.endsAt, data.timeZone, lang);
    const values = { business: data.business, day };

    return {
        to: data.to,
        subject: t("membershipEnding.subject", values),
        paragraphs: [greeting(t, data.name), t("membershipEnding.text", values)],
        action: { label: t("membershipEnding.action"), url: `/${lang}/dashboard/admin/my-business?tab=membership` },
        footer: t("footer"),
    };
}
