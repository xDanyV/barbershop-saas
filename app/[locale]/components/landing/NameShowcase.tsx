"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { createSlug } from "@/lib/slug-text";
import BookingDemo from "./BookingDemo";
import Reveal from "./Reveal";

const EXAMPLES = ["a", "b", "c"] as const;

// El visitante escribe el nombre de su barbería y ve al instante su enlace, su QR y su página de reservas.
// Sin JavaScript se ve el ejemplo inicial completo.
export default function NameShowcase({ siteUrl }: { siteUrl: string }) {
    const t = useTranslations("Landing.showcase");
    const locale = useLocale();
    const [name, setName] = useState(() => t("initial"));

    const shop = name.trim() || t("placeholder");
    const slug = createSlug(name) || t("fallback");
    const url = `${siteUrl}/${locale}/business/${slug}`;
    const shownUrl = url.replace(/^https?:\/\//, "");

    return (
        <section id="tu-pagina" aria-labelledby="showcase-title" className="scroll-mt-4 bg-(--brand-field) text-(--brand-field-ink)">
            <div className="landing-wrap py-[clamp(5rem,12vw,10rem)]">
                <h2 id="showcase-title" className="text-(length:--step-lead) font-normal text-(--brand-field-muted)">
                    <label htmlFor="shop-name">{t("title")}</label>
                </h2>
                <div data-ui className="mt-3">
                    <input
                        id="shop-name"
                        type="text"
                        value={name}
                        maxLength={40}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={t("placeholder")}
                        onChange={(event) => setName(event.target.value)}
                        className="landing-type-input w-full bg-transparent text-(--brand-field-ink) outline-none placeholder:text-(--brand-field-muted)"
                    />
                </div>

                <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-20">
                    <div className="flex flex-col">
                        <Reveal>
                            <p className="text-(length:--step-small) text-(--brand-field-muted)">{t("yourLink")}</p>
                            <p className="mt-1 break-all text-(length:--step-lead) leading-snug">{shownUrl}</p>
                        </Reveal>
                        <Reveal delay={80} className="mt-8 flex flex-wrap items-end gap-6">
                            <div data-ui className="bg-(--brand-paper) p-3">
                                <QRCodeSVG value={url} size={148} level="M" marginSize={0} title={t("qrAlt")} fgColor="#0f2733" bgColor="#ffffff" />
                            </div>
                            <p className="max-w-[30ch]">{t("text")}</p>
                        </Reveal>

                        <Reveal delay={160} className="mt-auto pt-12">
                            <p className="text-(length:--step-small) text-(--brand-field-muted)">{t("examplesLabel")}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {EXAMPLES.map((key) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setName(t(`examples.${key}`))}
                                        className="min-h-11 bg-[#1b3a48] px-4 text-[0.9375rem] transition-[background-color,transform] duration-150 hover:bg-[#25495a] active:scale-[0.97]"
                                    >
                                        {t(`examples.${key}`)}
                                    </button>
                                ))}
                            </div>
                        </Reveal>
                    </div>

                    <Reveal delay={120} className="flex justify-center lg:block">
                        <BookingDemo shop={shop} />
                    </Reveal>
                </div>
            </div>
        </section>
    );
}
