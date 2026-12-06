"use client";

import { use, useState } from "react";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { motion } from "framer-motion";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import BrandMark from "@/[locale]/components/BrandMark";
import LocaleSwitch from "@/[locale]/components/LocaleSwitch";
import RedirectingOverlay from "@/[locale]/components/RedirectingOverlay";

export default function LoginPage({ searchParams }: { searchParams: Promise<{ redirectTo?: string }> }) {
  const redirectFromUrl = safeRedirectPath(use(searchParams).redirectTo);
  const t = useTranslations("Login");
  const locale = useLocale();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Sesión iniciada: la pantalla de carga cubre el tiempo hasta que abre el panel
  const [entering, setEntering] = useState(false);
  const tStates = useTranslations("States");

  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(
          response.status === 429
            ? t("errors.tooManyAttempts")
            : response.status >= 500
              ? t("errors.server")
              : t("errors.invalidCredentials")
        );
        setLoading(false);
        return;
      }

      setEntering(true);

      if (redirectFromUrl) {
        window.location.href = redirectFromUrl;
        return;
      }

      if (data.user.role === "ADMIN" || data.user.role === "OWNER") {
        window.location.href = `/${locale}/dashboard/admin`;
        return;
      }

      if (data.user.role === "BARBER") {
        window.location.href = `/${locale}/dashboard/barber`;
        return;
      }

      if (data.user.role === "CUSTOMER") {
        window.location.href = `/${locale}/dashboard/customer/home`;
        return;
      }

      window.location.href = `/${locale}/login`;
    } catch {
      setError(t("errors.generic"));
      setEntering(false);
      setLoading(false);
    }
  };

  return (
    <main className="theme-field min-h-screen bg-[#0f2733] flex items-center justify-center px-4 relative overflow-hidden">
      {entering && <RedirectingOverlay label={tStates("entering")} />}
      <LocaleSwitch tone="dark" className="fixed right-2 top-2 z-20" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-xl h-75 bg-indigo-600/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-64 h-64 bg-indigo-900/15 blur-[100px] rounded-full pointer-events-none" />

      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(#6366f1 1px, transparent 1px), linear-gradient(90deg, #6366f1 1px, transparent 1px)`,
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative z-10 w-full max-w-sm sm:max-w-md">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-6 sm:mb-8"
        >
          <Link href="/" className="inline-block text-white font-black text-2xl tracking-tight">
            <BrandMark iconClassName="h-12 w-12 rounded-2xl bg-indigo-500/15 text-indigo-300" iconSize={22} />
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="bg-white/5 border border-white/10 rounded-2xl p-6 sm:p-8 backdrop-blur-md shadow-2xl"
        >
          <h1 className="text-xl sm:text-2xl font-black text-white mb-1 tracking-tight">
            {t("title")}
          </h1>

          <p className="text-gray-500 text-xs sm:text-sm mb-6 sm:mb-8 leading-relaxed">
            {t("subtitle")}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-gray-400 mb-1.5 block">
                {t("form.email")}
              </label>

              <input
                type="email"
                placeholder={t("form.emailPlaceholder")}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                className="w-full bg-white/5 border border-white/10 text-white placeholder:text-gray-600 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label className="text-xs font-medium text-gray-400 block">
                  {t("form.password")}
                </label>
                <Link href={`/${locale}/forgot-password`} className="text-xs font-bold text-indigo-400 transition-colors hover:text-indigo-300">
                  {t("forgot")}
                </Link>
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  className="w-full bg-white/5 border border-white/10 text-white placeholder:text-gray-600 rounded-xl px-4 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2"
              >
                {error}
              </motion.p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {t("buttons.signingIn")}
                </>
              ) : (
                t("buttons.signIn")
              )}
            </button>
          </form>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="text-center text-gray-500 text-xs sm:text-sm mt-8"
        >
          {t("register.question")}{" "}
          <Link
            href={redirectFromUrl ? `/register?redirectTo=${encodeURIComponent(redirectFromUrl)}` : "/register"}
            className="text-indigo-400 hover:text-indigo-300 font-bold transition-colors"
          >
            {t("register.action")}
          </Link>
        </motion.p>
      </div>
    </main>
  );
}