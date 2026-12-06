"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import BookingDemo from "./BookingDemo";

const STEPS = ["setup", "share", "book"] as const;

// El visitante escribe el nombre de su barbería y prueba su página de reservas ahí mismo.
// Al lado, los tres pasos de cómo funciona. Sin JavaScript se ve el ejemplo inicial completo.
export default function NameShowcase() {
    const t = useTranslations("Landing.showcase");
    const [name, setName] = useState(() => t("initial"));
    const shop = name.trim() || t("placeholder");

    return (
        <section id="como-funciona" aria-labelledby="showcase-title" className="scroll-mt-16 bg-(--brand-field) text-(--brand-field-ink)">
            <div className="landing-wrap grid gap-12 py-[clamp(4rem,8vw,7rem)] lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-20">
                <div className="min-w-0">
                    <h2 id="showcase-title" className="text-(length:--step-lead) font-normal text-(--brand-field-muted)">
                        <label htmlFor="shop-name">{t("title")}</label>
                    </h2>
                    <div data-ui className="mt-2">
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
                    <p className="mt-4 max-w-[38ch] text-(length:--step-lead) leading-snug">{t("text")}</p>

                    <p className="mt-12 text-(length:--step-small) font-semibold text-(--brand-field-muted)">{t("stepsTitle")}</p>
                    <ol className="mt-4 grid gap-6 sm:grid-cols-3">
                        {STEPS.map((step, index) => (
                            <motion.li
                                key={step}
                                initial={{ opacity: 0, y: 24 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, margin: "0px 0px -10% 0px" }}
                                transition={{ duration: 0.6, delay: index * 0.09, ease: [0.16, 1, 0.3, 1] }}
                            >
                                <span className="tabular block text-[2.5rem] font-semibold leading-none tracking-tight text-(--brand-accent)">
                                    {index + 1}
                                </span>
                                <span className="mt-3 block max-w-[24ch]">{t(`steps.${step}`)}</span>
                            </motion.li>
                        ))}
                    </ol>
                </div>

                <motion.div
                    className="flex justify-center lg:block"
                    initial={{ opacity: 0, y: 32 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "0px 0px -10% 0px" }}
                    transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                >
                    <BookingDemo shop={shop} />
                </motion.div>
            </div>
        </section>
    );
}
