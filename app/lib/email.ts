import { after } from "next/server";
import { BRAND_DOMAIN, BRAND_NAME } from "@/lib/brand";
import { getSiteUrl } from "@/lib/site";

// Correos con Resend (plan gratuito: 100 al día, 3,000 al mes) a través de su API HTTP.
// Sin RESEND_API_KEY no se envía nada y la app funciona igual.

export type EmailMessage = {
    to: string;
    subject: string;
    // Párrafos del cuerpo, en texto plano
    paragraphs: string[];
    // Botón principal: texto y ruta (o URL completa)
    action?: { label: string; url: string };
    // Nota pequeña al final, por ejemplo "Si no fuiste tú, ignora este correo"
    note?: string;
    footer: string;
};

export function emailEnabled() {
    return Boolean(process.env.RESEND_API_KEY);
}

function sender() {
    return process.env.EMAIL_FROM?.trim() || `${BRAND_NAME} <avisos@${BRAND_DOMAIN}>`;
}

function escapeHtml(value: string) {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function absoluteUrl(url: string) {
    return /^https?:\/\//.test(url) ? url : `${getSiteUrl()}${url}`;
}

// HTML sencillo con estilos en línea: los clientes de correo ignoran las hojas de estilo
export function renderEmailHtml(message: EmailMessage) {
    const paragraphs = message.paragraphs
        .map((text) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#0f2733">${escapeHtml(text)}</p>`)
        .join("");
    const action = message.action
        ? `<p style="margin:24px 0"><a href="${escapeHtml(absoluteUrl(message.action.url))}" style="display:inline-block;background:#0f2733;color:#f1f3f2;padding:14px 22px;font-size:16px;font-weight:600;text-decoration:none">${escapeHtml(message.action.label)}</a></p>`
        : "";
    const note = message.note ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#4b5f68">${escapeHtml(message.note)}</p>` : "";

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(message.subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f3f2;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td style="background:#0f2733;padding:18px 28px;color:#f1f3f2;font-size:20px;font-weight:600">${escapeHtml(BRAND_NAME)}</td></tr>
<tr><td style="padding:28px">${paragraphs}${action}${note}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #e4dccb;font-size:12px;line-height:1.5;color:#4b5f68">${escapeHtml(message.footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

export function renderEmailText(message: EmailMessage) {
    return [
        ...message.paragraphs,
        message.action ? `${message.action.label}: ${absoluteUrl(message.action.url)}` : "",
        message.note ?? "",
        "--",
        message.footer,
    ]
        .filter(Boolean)
        .join("\n\n");
}

export async function sendEmail(message: EmailMessage) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return { sent: false };

    try {
        // RESEND_API_URL solo sirve para pruebas locales con un servidor falso
        const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                from: sender(),
                to: [message.to],
                subject: message.subject,
                html: renderEmailHtml(message),
                text: renderEmailText(message),
            }),
        });

        if (!res.ok) {
            // Sin mostrar la dirección: solo el código y el motivo que da Resend
            console.error("Email send error:", res.status, (await res.text()).slice(0, 300));
            return { sent: false };
        }

        return { sent: true };
    } catch (error) {
        console.error("Email send error:", error);
        return { sent: false };
    }
}

// Se envía después de responder, igual que los push
export function sendEmailLater(task: () => Promise<unknown>) {
    const run = () => task().catch((error) => console.error("Email task error:", error));

    try {
        after(run);
    } catch {
        void run();
    }
}
