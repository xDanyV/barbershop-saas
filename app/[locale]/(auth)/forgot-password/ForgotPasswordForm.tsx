"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { authPrimaryButton } from "../AuthShell";

const inputClass =
    "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-gray-600 transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/50";

// Pide el enlace por correo; la respuesta es la misma exista o no la cuenta
export default function ForgotPasswordForm() {
    const t = useTranslations("PasswordReset.forgot");
    const locale = useLocale();
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [working, setWorking] = useState(false);
    const [sent, setSent] = useState(false);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setError("");
        setWorking(true);

        try {
            const res = await fetch("/api/password-reset/request", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, locale }),
            });

            if (res.ok) return setSent(true);
            setError(res.status === 429 ? t("errors.tooMany") : t("errors.generic"));
        } catch {
            setError(t("errors.generic"));
        } finally {
            setWorking(false);
        }
    };

    if (sent) {
        return (
            <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                {t("sent")}
            </p>
        );
    }

    return (
        <form onSubmit={submit} className="space-y-4">
            <div>
                <label htmlFor="reset-email" className="mb-1.5 block text-xs font-medium text-gray-400">
                    {t("emailLabel")}
                </label>
                <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    maxLength={200}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className={inputClass}
                />
            </div>
            {error && (
                <p role="alert" className="text-sm text-red-300">
                    {error}
                </p>
            )}
            <button type="submit" disabled={working} className={authPrimaryButton}>
                {working ? t("sending") : t("send")}
            </button>
        </form>
    );
}
