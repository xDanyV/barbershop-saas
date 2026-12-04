import { afterEach, describe, expect, it, vi } from "vitest";
import { emailEnabled, renderEmailHtml, renderEmailText, sendEmail } from "@/lib/email";
import { buildAppointmentEmail, buildMembershipEndingEmail, emailLang } from "@/lib/notifications/emails";

const TZ = "America/Tijuana";
// 14 de noviembre de 2026, 10:30 a. m. en Tijuana (UTC-8)
const DATE = new Date("2026-11-14T18:30:00Z");

describe("email rendering", () => {
    const base = { to: "ana@example.com", subject: "Hola", paragraphs: ["Uno"], footer: "Pie" };

    it("escapes text that comes from users", () => {
        const html = renderEmailHtml({ ...base, paragraphs: ['<script>alert("x")</script> & Co'] });
        expect(html).not.toContain("<script>alert");
        expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; Co");
    });

    it("turns relative action links into full site URLs", () => {
        const html = renderEmailHtml({ ...base, action: { label: "Ver", url: "/es/dashboard" } });
        expect(html).toMatch(/href="https?:\/\/[^"]+\/es\/dashboard"/);
    });

    it("includes the link in the plain-text version", () => {
        const text = renderEmailText({ ...base, action: { label: "Ver", url: "https://snipo.mx/es" } });
        expect(text).toContain("Ver: https://snipo.mx/es");
        expect(text).toContain("Pie");
    });
});

describe("sending", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it("does nothing without an API key", async () => {
        vi.stubEnv("RESEND_API_KEY", "");
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);

        expect(emailEnabled()).toBe(false);
        expect(await sendEmail({ to: "a@b.mx", subject: "s", paragraphs: ["p"], footer: "f" })).toEqual({ sent: false });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("posts to Resend with the key and reports failures without throwing", async () => {
        vi.stubEnv("RESEND_API_KEY", "re_test");
        const fetchMock = vi.fn().mockResolvedValueOnce(new Response("{}", { status: 200 })).mockResolvedValueOnce(new Response("bad", { status: 422 }));
        vi.stubGlobal("fetch", fetchMock);
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(await sendEmail({ to: "a@b.mx", subject: "s", paragraphs: ["p"], footer: "f" })).toEqual({ sent: true });
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://api.resend.com/emails");
        expect(init.headers.Authorization).toBe("Bearer re_test");
        expect(JSON.parse(init.body)).toMatchObject({ to: ["a@b.mx"], subject: "s" });

        expect(await sendEmail({ to: "a@b.mx", subject: "s", paragraphs: ["p"], footer: "f" })).toEqual({ sent: false });
    });
});

describe("email texts", () => {
    const data = { to: "ana@example.com", name: "Ana López", service: "Corte", business: "Barbería Norte", barber: "Luis", date: DATE, timeZone: TZ };

    it("uses Spanish unless the account is in English", () => {
        expect(emailLang("en")).toBe("en");
        expect(emailLang("fr")).toBe("es");
        expect(emailLang(null)).toBe("es");
    });

    it("writes the appointment in the barbershop's time zone", () => {
        const es = buildAppointmentEmail("bookedCustomer", { ...data, locale: "es" });
        expect(es.subject).toBe("Cita confirmada en Barbería Norte");
        expect(es.paragraphs[0]).toBe("Hola Ana:");
        expect(es.paragraphs[1]).toContain("Corte con Luis");
        expect(es.paragraphs[1]).toContain("14 de noviembre");
        expect(es.paragraphs[1]).toMatch(/10:30/);
        expect(es.action.url).toBe("/es/dashboard/customer/home");

        const en = buildAppointmentEmail("reminder", { ...data, locale: "en" });
        expect(en.subject).toMatch(/^Your appointment is today at 10:30/);
        expect(en.action.url).toBe("/en/dashboard/customer/home");
    });

    it("links the membership notice to the membership tab", () => {
        const email = buildMembershipEndingEmail({ to: "o@x.mx", name: null, locale: "es", business: "Barbería Norte", endsAt: DATE, timeZone: TZ });
        expect(email.paragraphs[0]).toBe("Hola:");
        expect(email.subject).toContain("Barbería Norte");
        expect(email.action.url).toBe("/es/dashboard/admin/my-business?tab=membership");
    });
});

describe("password reset email text", () => {
    it("says the link lasts one hour, in singular", async () => {
        const { createTranslator } = await import("next-intl");
        const es = (await import("../messages/es.json")).default;
        const en = (await import("../messages/en.json")).default;
        const tEs = createTranslator({ locale: "es", messages: es, namespace: "Email" });
        const tEn = createTranslator({ locale: "en", messages: en, namespace: "Email" });
        expect(tEs("reset.text", { hours: 1 })).toContain("vence en 1 hora.");
        expect(tEn("reset.text", { hours: 1 })).toContain("expires in 1 hour.");
    });
});
