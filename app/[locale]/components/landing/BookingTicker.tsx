import { getTranslations } from "next-intl/server";

// Citas de muestra que van cayendo en la agenda: una tira que corre bajo la frase del inicio
const ITEMS = [
    { time: "10:30 AM", service: "cut" },
    { time: "11:00 AM", service: "both" },
    { time: "12:30 PM", service: "beard" },
    { time: "1:00 PM", service: "cut" },
    { time: "3:30 PM", service: "both" },
    { time: "4:00 PM", service: "cut" },
    { time: "5:30 PM", service: "beard" },
    { time: "6:00 PM", service: "both" },
    { time: "7:30 PM", service: "cut" },
] as const;

export default async function BookingTicker({ locale }: { locale: string }) {
    const t = await getTranslations({ locale, namespace: "Landing" });

    const row = (copy: number) =>
        ITEMS.map((item) => (
            <li
                key={`${copy}-${item.time}`}
                className="flex shrink-0 items-center gap-4 rounded-xl bg-(--brand-paper) py-3 pl-4 pr-5"
            >
                <span className="tabular text-[1.0625rem] font-semibold">{item.time}</span>
                <span className="text-[0.9375rem] text-(--brand-muted)">{t(`demo.services.${item.service}`)}</span>
                <span className="flex items-center gap-1.5 text-[0.8125rem] font-semibold">
                    <span className="h-2 w-2 rounded-full bg-(--brand-accent)" />
                    {t("hero.booked")}
                </span>
            </li>
        ));

    return (
        <div aria-label={t("hero.tickerLabel")} role="img" className="ticker overflow-hidden py-2">
            <ul aria-hidden="true" className="ticker-track flex w-max gap-3">
                {row(0)}
                {row(1)}
            </ul>
        </div>
    );
}
