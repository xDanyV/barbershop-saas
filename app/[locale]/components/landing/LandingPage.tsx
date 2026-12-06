import { getTranslations } from "next-intl/server";
import { Link } from "../../../../i18n/routing";
import { BILLING_PLANS } from "@/lib/billing/pricing";
import { brandFontClasses } from "../../brand";
import BookingTicker from "./BookingTicker";
import FaqList from "./FaqList";
import FeatureScroller from "./FeatureScroller";
import FooterName from "./FooterName";
import LandingNav from "./LandingNav";
import NameShowcase from "./NameShowcase";
import NextSlot from "./NextSlot";
import PriceCounter from "./PriceCounter";
import Reveal from "./Reveal";

// Fotos de ciudades de Baja California, todas CC0 o dominio público (no piden crédito). Nunca muestran a un cliente real.
const ROWS = [
    { key: "time", src: "/landing/zona-rio.jpg", position: "object-[45%_50%]" },
    { key: "pesos", src: "/landing/tecate-centro.jpg", position: "object-[62%_60%]" },
    { key: "english", src: "/landing/ciudad-de-noche.jpg", position: "object-[50%_62%]" },
    { key: "team", src: "/landing/ensenada-calle.jpg", position: "object-[30%_60%]" },
    { key: "noshow", src: "/landing/mexicali-muro.jpg", position: "object-[50%_55%]" },
    { key: "page", src: "/landing/ensenada-puente.jpg", position: "object-[50%_60%]" },
] as const;

const FAQ_KEYS = ["app", "team", "closed", "double", "noshow", "english", "pay"] as const;

const primaryButton =
    "inline-flex min-h-12 items-center justify-center whitespace-nowrap bg-(--brand-ink) px-6 font-semibold text-(--brand-paper) transition-[opacity,transform] duration-150 hover:opacity-90 active:translate-y-px";

export default async function LandingPage({ locale }: { locale: string }) {
    const t = await getTranslations({ locale, namespace: "Landing" });
    const year = new Date().getFullYear();
    const founderPrice = `$${BILLING_PLANS.FOUNDER.monthlyPriceCents / 100}`;

    const navLinks = [
        { href: "#como-funciona", label: t("nav.how") },
        { href: "#funciones", label: t("nav.features") },
        { href: "#precio", label: t("nav.pricing") },
        { href: "#preguntas", label: t("nav.faq") },
    ];

    const rows = ROWS.map((row) => ({
        ...row,
        title: t(`features.rows.${row.key}.title`),
        text: t(`features.rows.${row.key}.text`),
        alt: t(`features.rows.${row.key}.alt`),
    }));

    const faq = FAQ_KEYS.map((key) => ({ q: t(`faq.items.${key}.q`), a: t(`faq.items.${key}.a`) }));

    return (
        <div className={`brand landing ${brandFontClasses} min-h-svh`}>
            <LandingNav links={navLinks} loginLabel={t("nav.login")} startLabel={t("nav.start")} />

            <main>
                {/* La frase es el diseño: en lugar de una palabra van las siguientes horas libres, como en la página de reservas */}
                <section className="flex flex-col justify-between gap-12 pb-8 pt-[7svh] lg:min-h-[calc(100svh-4rem)] lg:pt-[9svh]">
                    <div className="landing-wrap w-full">
                        <h1 className="landing-display text-[clamp(2.2rem,12vw,4rem)] sm:text-[clamp(2.2rem,9.4vw,9.5rem)]">
                            <span className="mask-line">
                                <span style={{ "--d": "0ms" } as React.CSSProperties}>
                                    {t("hero.lineA")} <NextSlot />
                                </span>
                            </span>
                            <span className="mask-line">
                                <span style={{ "--d": "110ms" } as React.CSSProperties}>{t("hero.lineB")}</span>
                            </span>
                        </h1>
                        <div className="hero-fade mt-12 flex flex-col gap-8 lg:mt-16 lg:flex-row lg:items-end lg:justify-between">
                            <p className="max-w-[40ch] text-(length:--step-lead) leading-snug">{t("hero.lead")}</p>
                            <Link href="/register?intent=owner" className={`${primaryButton} self-start lg:self-auto`}>
                                {t("hero.primary")}
                            </Link>
                        </div>
                    </div>
                    <div className="hero-fade">
                        <BookingTicker locale={locale} />
                    </div>
                </section>

                {/* Lo vivo de la página: escribe el nombre y prueba tu página de reservas */}
                <div className="landing-gap">
                    <NameShowcase />
                </div>

                <FeatureScroller id="funciones" title={t("features.title")} lead={t("features.lead")} rows={rows} />

                {/* Precio: toda la oferta es una frase, con la cifra como un bloque dentro de la línea */}
                <section id="precio" aria-labelledby="pricing-title" className="landing-gap scroll-mt-16 bg-(--brand-sand)">
                    <div className="landing-wrap flex min-h-[80svh] flex-col justify-center py-[clamp(5rem,10vw,9rem)]">
                        <h2 id="pricing-title" className="landing-display landing-display-2">
                            <span className="sr-only">{t("pricing.title")}: </span>
                            <Reveal as="span" className="block">
                                {t("pricing.lineA")}
                            </Reveal>
                            <Reveal as="span" delay={90} className="block">
                                <PriceCounter value={BILLING_PLANS.BASIC.monthlyPriceCents / 100} /> {t("pricing.lineB")}
                            </Reveal>
                        </h2>
                        <div className="mt-16 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                            <Reveal delay={160} as="p" className="max-w-[46ch] text-(length:--step-lead) leading-snug">
                                {t("pricing.text")}
                            </Reveal>
                            <Reveal delay={220} className="flex flex-col gap-3 lg:items-end">
                                <Link href="/register?intent=owner" className={primaryButton}>
                                    {t("pricing.button")}
                                </Link>
                                <p className="max-w-[34ch] lg:text-right">{t("pricing.founder", { price: founderPrice })}</p>
                            </Reveal>
                        </div>
                    </div>
                </section>

                {/* Preguntas: una columna centrada, una respuesta abierta a la vez */}
                <section id="preguntas" aria-labelledby="faq-title" className="landing-wrap landing-gap scroll-mt-16">
                    <div className="mx-auto max-w-3xl">
                        <Reveal as="h2" className="landing-head text-center">
                            <span id="faq-title">{t("faq.title")}</span>
                        </Reveal>
                        <div className="mt-12 lg:mt-16">
                            <FaqList items={faq} />
                        </div>
                    </div>
                </section>

                {/* Cierre: los colores se invierten y la frase del inicio regresa */}
                <section aria-labelledby="cta-title" className="landing-gap bg-(--brand-field) text-(--brand-field-ink)">
                    <div className="landing-wrap flex min-h-[70svh] flex-col justify-between gap-16 py-[clamp(4rem,10vw,8rem)]">
                        <h2 id="cta-title" className="landing-display landing-display-2">
                            <Reveal as="span" className="block">
                                {t("cta.lineA")}
                            </Reveal>
                            <Reveal as="span" delay={90} className="block">
                                {t("cta.lineB")}
                            </Reveal>
                        </h2>
                        <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
                            <Reveal delay={160} as="p" className="max-w-[34ch] text-(length:--step-lead) leading-snug">
                                {t("cta.text")}
                            </Reveal>
                            <Reveal delay={220}>
                                <Link
                                    href="/register?intent=owner"
                                    className="inline-flex min-h-14 w-full items-center justify-center whitespace-nowrap bg-(--brand-accent) px-7 font-semibold text-(--brand-ink) transition-[filter,transform] duration-150 hover:brightness-105 active:translate-y-px sm:w-auto"
                                >
                                    {t("cta.button")}
                                </Link>
                            </Reveal>
                        </div>
                    </div>
                </section>
            </main>

            {/* Pie: enlaces y el nombre completo a todo lo ancho */}
            <footer className="bg-(--brand-field) text-(--brand-field-ink)">
                <div className="landing-wrap pt-10 text-(length:--step-small) text-(--brand-field-muted)">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-baseline sm:justify-between">
                        <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] text-(--brand-field-ink)">
                            <a href="#como-funciona" className="hover:underline">{t("footer.links.how")}</a>
                            <a href="#precio" className="hover:underline">{t("footer.links.pricing")}</a>
                            <a href="#preguntas" className="hover:underline">{t("footer.links.faq")}</a>
                            <Link href="/login" className="hover:underline">{t("footer.links.login")}</Link>
                            <Link href="/privacy" className="hover:underline">{t("footer.links.privacy")}</Link>
                            <Link href="/terms" className="hover:underline">{t("footer.links.terms")}</Link>
                        </nav>
                        <p>{t("footer.rights", { year })}</p>
                    </div>
                </div>
                <div className="landing-wrap">
                    <FooterName />
                </div>
            </footer>
        </div>
    );
}
