"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { BusinessBillingStatus, BusinessPlanType, PaymentMethod } from "@prisma/client";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { brandFontClasses } from "@/[locale]/brand";
import { formatPriceFromCents, getBillingPlan } from "@/lib/billing/pricing";
import BrandDialog, { brandPrimaryButton } from "@/[locale]/components/BrandDialog";
import CardForm from "./CardForm";

type Props = {
    billingStatus: BusinessBillingStatus;
    billingPlan: BusinessPlanType;
    subscriptionEndsAt?: string | Date | null;
};

type Payment = {
    id: string;
    amountCents: number;
    method: PaymentMethod;
    months: number;
    paidAt: string;
    periodEnd: string;
    providerPaymentId: string | null;
};

type AutoBilling = {
    available: boolean;
    manualOnly: boolean;
    autoRenew: boolean;
    cardBrand: string | null;
    cardLastFour: string | null;
    monthlyPriceCents: number;
    currency: string;
};

type Data = {
    payments: Payment[];
    instructions: string | null;
    autoBilling: AutoBilling | null;
};

// Nombre corto de la marca de la tarjeta a partir del id de Mercado Pago ("debvisa" -> "Visa")
function cardBrandLabel(brand: string | null) {
    if (!brand) return null;
    const value = brand.replace(/^deb/, "");
    const names: Record<string, string> = { visa: "Visa", master: "Mastercard", amex: "American Express" };
    return names[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
}

export default function BusinessBillingCard({ billingStatus, billingPlan, subscriptionEndsAt }: Props) {
    const t = useTranslations("Billing");
    const tApi = useTranslations("ApiErrors");
    const locale = useLocale();
    const router = useRouter();
    const [data, setData] = useState<Data | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [turningOff, setTurningOff] = useState(false);
    const [confirmOff, setConfirmOff] = useState(false);
    const [chargeConfirm, setChargeConfirm] = useState<{ immediate: boolean; date: Date } | null>(null);
    const [chargeNow, setChargeNow] = useState(false);

    const load = useCallback(async () => {
        const result = await fetch("/api/protected/businesses/me/payments")
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null);
        setData(result ?? { payments: [], instructions: null, autoBilling: null });
        // Se encontró un cobro que no había llegado: el estado y el aviso de arriba vienen del servidor
        if (result?.reconciled > 0) router.refresh();
    }, [router]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
        load();
    }, [load]);

    const formatDate = (date: string | Date) =>
        new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
            day: "numeric",
            month: "long",
            year: "numeric",
        }).format(new Date(date));

    const auto = data?.autoBilling ?? null;
    const priceCents = auto?.monthlyPriceCents ?? getBillingPlan(billingPlan).monthlyPriceCents;
    const currency = auto?.currency ?? "MXN";
    const canUseCard = Boolean(auto?.available && !auto.manualOnly);

    // Antes del formulario se explica el cobro: igual que el servidor, si la membresía sigue vigente
    // el primer cobro es al terminar; si ya venció, Mercado Pago cobra hoy
    const openChargeConfirm = () => {
        const now = Date.now();
        const end = subscriptionEndsAt ? new Date(subscriptionEndsAt) : null;
        const stillValid = (billingStatus === "TRIALING" || billingStatus === "ACTIVE") && end !== null && end.getTime() > now + 60 * 60 * 1000;

        if (stillValid && end) {
            setChargeConfirm({ immediate: false, date: end });
            return;
        }

        const next = new Date(now);
        next.setMonth(next.getMonth() + 1);
        setChargeConfirm({ immediate: true, date: next });
    };

    const confirmCharge = () => {
        setChargeNow(Boolean(chargeConfirm?.immediate));
        setChargeConfirm(null);
        setShowForm(true);
    };

    const saveCard = useCallback(
        async (card: { cardToken: string; email: string; paymentMethodId: string | null }) => {
            const res = await fetch("/api/protected/businesses/me/subscription", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(card),
            }).catch(() => null);

            if (!res?.ok) {
                const body = await res?.json().catch(() => null);
                const code = body?.code as string | undefined;
                const message = code && tApi.has(code) ? tApi(code) : t("auto.errors.save");
                toast.error(message);
                // El formulario de Mercado Pago queda listo para intentar con otra tarjeta
                throw new Error(message);
            }

            toast.success(t("auto.saved"));
            setShowForm(false);
            await load();
            // El aviso de membresía de arriba se arma en el servidor: se vuelve a pedir
            router.refresh();
        },
        [load, router, t, tApi]
    );

    const turnOff = async () => {
        setTurningOff(true);
        const res = await fetch("/api/protected/businesses/me/subscription", { method: "DELETE" }).catch(() => null);
        setTurningOff(false);

        if (!res?.ok) {
            toast.error(t("auto.errors.turnOff"));
            return;
        }

        setConfirmOff(false);
        toast.success(t("auto.turnedOff"));
        await load();
        router.refresh();
    };

    const brand = cardBrandLabel(auto?.cardBrand ?? null);

    return (
        <section className={`brand ${brandFontClasses} p-5 sm:p-8`} style={{ background: "var(--brand-paper)" }}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                <h2 className="brand-display text-(length:--step-head)">{t("card.title")}</h2>
                <p className="font-semibold">{t(`status.${billingStatus}`)}</p>
            </div>

            <p className="mt-2 max-w-[60ch] text-(--brand-muted)">{t(`descriptions.${billingStatus}`)}</p>

            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
                <div>
                    <dt className="text-(length:--step-small) text-(--brand-muted)">{t("card.plan")}</dt>
                    <dd className="mt-1 font-semibold">{t(`plans.${billingPlan}`)}</dd>
                </div>
                <div>
                    <dt className="text-(length:--step-small) text-(--brand-muted)">{t("card.price")}</dt>
                    <dd className="tabular mt-1 font-semibold">
                        {formatPriceFromCents(priceCents)} {currency}
                        {t("card.perMonth")}
                    </dd>
                </div>
                {subscriptionEndsAt && (
                    <div>
                        <dt className="text-(length:--step-small) text-(--brand-muted)">
                            {billingStatus === "TRIALING" ? t("card.trialEnds") : t("card.validUntil")}
                        </dt>
                        <dd className="mt-1 font-semibold">{formatDate(subscriptionEndsAt)}</dd>
                    </div>
                )}
            </dl>

            {canUseCard && auto && (
                <div className="mt-6 p-4 sm:p-5" style={{ background: "var(--brand-bg)" }}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                        <h3 className="font-semibold">{t("auto.title")}</h3>
                        <p className="font-semibold">{auto.autoRenew ? t("auto.on") : t("auto.off")}</p>
                    </div>

                    {auto.autoRenew ? (
                        <>
                            <p className="mt-1 text-(--brand-muted)">
                                {t("auto.onDescription", {
                                    price: formatPriceFromCents(priceCents),
                                    card: brand && auto.cardLastFour ? `${brand} •••• ${auto.cardLastFour}` : brand ?? t("auto.yourCard"),
                                })}
                            </p>
                            {subscriptionEndsAt && (
                                <p className="mt-1 text-(--brand-muted)">
                                    {billingStatus === "PAST_DUE" || billingStatus === "SUSPENDED"
                                        ? t("auto.chargePending")
                                        : t("auto.nextCharge", { date: formatDate(subscriptionEndsAt) })}
                                </p>
                            )}
                            {!showForm && (
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowForm(true)}
                                        className="min-h-11 border border-(--brand-surface) px-4 text-(length:--step-small) font-semibold transition-colors hover:border-(--brand-ink)"
                                    >
                                        {t("auto.changeCard")}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setConfirmOff(true)}
                                        disabled={turningOff}
                                        className="min-h-11 px-4 text-(length:--step-small) font-semibold underline underline-offset-4 disabled:opacity-50"
                                    >
                                        {turningOff ? t("auto.turningOff") : t("auto.turnOff")}
                                    </button>
                                </div>
                            )}
                        </>
                    ) : (
                        <>
                            <p className="mt-1 max-w-[60ch] text-(--brand-muted)">
                                {t(billingStatus === "TRIALING" ? "auto.offTrialDescription" : "auto.offDescription", {
                                    price: formatPriceFromCents(priceCents),
                                })}
                            </p>
                            {!showForm && (
                                <button
                                    type="button"
                                    onClick={openChargeConfirm}
                                    className="mt-4 min-h-11 bg-(--brand-ink) px-5 text-(length:--step-small) font-semibold text-(--brand-paper) transition-opacity hover:opacity-90"
                                >
                                    {t("auto.addCard")}
                                </button>
                            )}
                        </>
                    )}

                    {showForm && (
                        <div className="mt-4">
                            <CardForm
                                amountCents={priceCents}
                                submitLabel={
                                    auto.autoRenew
                                        ? t("auto.saveNewCard")
                                        : chargeNow
                                            ? t("auto.payAndTurnOn", { price: formatPriceFromCents(priceCents) })
                                            : t("auto.turnOn")
                                }
                                onSubmit={saveCard}
                            />
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="mt-2 min-h-11 text-(length:--step-small) font-semibold underline underline-offset-4"
                            >
                                {t("auto.cancel")}
                            </button>
                        </div>
                    )}
                </div>
            )}

            {data?.instructions && !auto?.autoRenew && (
                <div className="mt-6 p-4" style={{ background: "var(--brand-bg)" }}>
                    <h3 className="font-semibold">{canUseCard ? t("card.otherWays") : t("card.howToPay")}</h3>
                    <p className="mt-1 whitespace-pre-line text-(--brand-muted)">{data.instructions}</p>
                </div>
            )}

            <h3 className="mt-8 font-semibold">{t("card.history")}</h3>

            {data === null ? (
                <p className="mt-2 text-(--brand-muted)">{t("card.loading")}</p>
            ) : data.payments.length === 0 ? (
                <p className="mt-2 text-(--brand-muted)">{t("card.noPayments")}</p>
            ) : (
                <ul className="mt-2 divide-y divide-(--brand-surface)">
                    {data.payments.map((payment) => (
                        <li key={payment.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                            <span>
                                <span className="tabular font-semibold">{formatPriceFromCents(payment.amountCents)}</span>
                                <span className="text-(--brand-muted)">
                                    {" · "}
                                    {payment.providerPaymentId ? t("card.autoMethod") : t(`methods.${payment.method}`)}
                                </span>
                            </span>
                            <span className="text-(length:--step-small) text-(--brand-muted)">
                                {t("card.paidOn", { date: formatDate(payment.paidAt) })}
                            </span>
                        </li>
                    ))}
                </ul>
            )}

            {chargeConfirm && (
                <BrandDialog
                    title={
                        chargeConfirm.immediate
                            ? t("auto.confirmTitleNow", { price: formatPriceFromCents(priceCents) })
                            : t("auto.confirmTitleLater")
                    }
                    subtitle={t(
                        chargeConfirm.immediate
                            ? "auto.confirmNow"
                            : billingStatus === "TRIALING"
                                ? "auto.confirmLaterTrial"
                                : "auto.confirmLater",
                        { price: formatPriceFromCents(priceCents), date: formatDate(chargeConfirm.date) }
                    )}
                    closeLabel={t("auto.cancel")}
                    onClose={() => setChargeConfirm(null)}
                >
                    <div className="flex flex-col gap-3 sm:flex-row-reverse">
                        <button type="button" onClick={confirmCharge} className={brandPrimaryButton}>
                            {t("auto.confirmContinue")}
                        </button>
                        <button
                            type="button"
                            onClick={() => setChargeConfirm(null)}
                            className="inline-flex min-h-12 w-full items-center justify-center border border-(--brand-surface) px-6 font-semibold transition-colors hover:border-(--brand-ink)"
                        >
                            {t("auto.cancel")}
                        </button>
                    </div>
                </BrandDialog>
            )}

            {confirmOff && (
                <BrandDialog
                    title={t("auto.turnOffTitle")}
                    subtitle={t("auto.turnOffConfirm", { date: subscriptionEndsAt ? formatDate(subscriptionEndsAt) : "—" })}
                    closeLabel={t("auto.keepOn")}
                    onClose={() => !turningOff && setConfirmOff(false)}
                >
                    <div className="flex flex-col gap-3 sm:flex-row-reverse">
                        <button type="button" onClick={turnOff} disabled={turningOff} className={brandPrimaryButton}>
                            {turningOff ? t("auto.turningOff") : t("auto.confirmTurnOff")}
                        </button>
                        <button
                            type="button"
                            onClick={() => setConfirmOff(false)}
                            disabled={turningOff}
                            className="inline-flex min-h-12 w-full items-center justify-center border border-(--brand-surface) px-6 font-semibold transition-colors hover:border-(--brand-ink) disabled:opacity-50"
                        >
                            {t("auto.keepOn")}
                        </button>
                    </div>
                </BrandDialog>
            )}
        </section>
    );
}
