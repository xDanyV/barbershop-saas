import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";
import { Link } from "../../../../i18n/routing";
import BrandMark from "@/[locale]/components/BrandMark";
import LocaleSwitch from "@/[locale]/components/LocaleSwitch";
import { BILLING_PLANS } from "@/lib/billing/pricing";
import { getSiteUrl } from "@/lib/site";
import { brandFontClasses } from "../../brand";
import NameShowcase from "./NameShowcase";
import NextSlot from "./NextSlot";
import Reveal from "./Reveal";

// Fotos de colecciones abiertas (se acreditan en el pie). Muestran Tijuana y el oficio, nunca a un cliente real.
const CREDITS = [
    { title: "Underneath Avenida Revolucion arch, Tijuana", author: "BrokenSphere", licence: "CC BY-SA 3.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0/", url: "https://commons.wikimedia.org/w/index.php?curid=8949887" },
    { title: "Sunset Playas de Tijuana", author: "Cbojorquez75", licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/w/index.php?curid=41451914" },
    { title: "Tijuana skyline", author: "Urbaner44", licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/w/index.php?curid=104910998" },
    { title: "Barber Pole", author: "Elisabeth Fulda", licence: "CC0", licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/", url: "https://commons.wikimedia.org/w/index.php?curid=82159399" },
    { title: "Shaving with a Wacker straight razor", author: "Frank Schulenburg", licence: "CC0", licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/", url: "https://commons.wikimedia.org/w/index.php?curid=32725078" },
    { title: "Scottsdale-1905 Barber Chair", author: "Marine 69-71", licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/w/index.php?curid=83614540" },
];

// Etapas de "Cómo funciona": el ancho de cada una sigue lo que de verdad tarda (registrarse es una astilla)
const STAGES = [
    { key: "setup", grow: 14, className: "bg-(--brand-sand) text-(--brand-ink)" },
    { key: "share", grow: 22, className: "bg-[#c9d4d1] text-(--brand-ink)" },
    { key: "book", grow: 64, className: "bg-(--brand-field) text-(--brand-field-ink)" },
] as const;

// Filas de "Hecho para Tijuana", cada una con su foto en el margen, de tamaños distintos a propósito
const ROWS = [
    { key: "time", src: "/landing/avenida-revolucion.jpg", frame: "w-[min(100%,440px)] aspect-3/2", position: "object-[60%_55%]" },
    { key: "pesos", src: "/landing/playas-de-tijuana.jpg", frame: "w-[min(70%,300px)] aspect-4/5", position: "object-[40%_50%]" },
    { key: "english", src: "/landing/tijuana-panoramica.jpg", frame: "w-[min(100%,460px)] aspect-16/9", position: "object-[50%_45%]" },
    { key: "team", src: "/landing/poste-de-barbero.jpg", frame: "w-[min(55%,260px)] aspect-square", position: "object-[50%_22%]" },
    { key: "noshow", src: "/landing/navaja.jpg", frame: "w-[min(70%,320px)] aspect-4/5", position: "object-[55%_62%]" },
    { key: "page", src: "/landing/silla-de-barbero.jpg", frame: "w-[min(100%,400px)] aspect-3/2", position: "object-[50%_62%]" },
] as const;

const FAQ_KEYS = ["app", "team", "closed", "double", "noshow", "english", "pay"] as const;

const primaryButton =
    "inline-flex min-h-12 items-center justify-center whitespace-nowrap bg-(--brand-ink) px-6 font-semibold text-(--brand-paper) transition-[opacity,transform] duration-150 hover:opacity-90 active:translate-y-px";

export default async function LandingPage({ locale }: { locale: string }) {
    const t = await getTranslations({ locale, namespace: "Landing" });
    const year = new Date().getFullYear();
    const basicPrice = `$${BILLING_PLANS.BASIC.monthlyPriceCents / 100}`;
    const founderPrice = `$${BILLING_PLANS.FOUNDER.monthlyPriceCents / 100}`;

    const navLinks = [
        { href: "#como-funciona", label: t("nav.how") },
        { href: "#tijuana", label: t("nav.tijuana") },
        { href: "#precio", label: t("nav.pricing") },
        { href: "#preguntas", label: t("nav.faq") },
    ];

    return (
        <div className={`brand landing ${brandFontClasses} min-h-svh`}>
            <header className="landing-wrap flex items-center justify-between gap-4 py-5">
                <BrandMark iconClassName="h-9 w-9 bg-(--brand-ink) text-(--brand-paper)" iconSize={18} />
                <nav aria-label="Principal" className="flex items-center gap-5 whitespace-nowrap text-[0.9375rem] lg:gap-7">
                    {navLinks.map((link) => (
                        <a key={link.href} href={link.href} className="hidden underline-offset-4 hover:underline lg:inline">
                            {link.label}
                        </a>
                    ))}
                    <LocaleSwitch className="-mx-2" />
                    <Link href="/login" className="underline-offset-4 hover:underline">
                        {t("nav.login")}
                    </Link>
                    <Link href="/register?intent=owner" className="hidden min-h-10 items-center whitespace-nowrap bg-(--brand-ink) px-4 font-semibold text-(--brand-paper) transition-[opacity,transform] duration-150 hover:opacity-90 active:translate-y-px sm:inline-flex">
                        {t("nav.start")}
                    </Link>
                </nav>
            </header>

            <main>
                {/* La frase es el diseño: en lugar de una palabra va la siguiente hora libre, como en la página de reservas */}
                <section className="landing-wrap flex flex-col justify-between gap-12 pb-10 pt-[9svh] lg:min-h-[calc(88svh-5rem)] lg:gap-14 lg:pt-[11svh] sm:pb-14">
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
                    <div className="hero-fade flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                        <p className="max-w-[42ch] text-(length:--step-lead) leading-snug">{t("hero.lead")}</p>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                            <Link href="/register?intent=owner" className={primaryButton}>
                                {t("hero.primary")}
                            </Link>
                            <Link href="/login" className="font-semibold underline underline-offset-4 hover:no-underline">
                                {t("hero.secondary")}
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Cómo funciona: la barra de progreso del producto, a todo el ancho */}
                <section id="como-funciona" aria-labelledby="how-title" className="landing-wrap landing-gap scroll-mt-4">
                    <Reveal as="h2" className="landing-head">
                        <span id="how-title">{t("how.title")}</span>
                    </Reveal>
                    <ol data-ui className="mt-14 flex flex-col gap-1.5 lg:flex-row">
                        {STAGES.map((stage, index) => (
                            <li key={stage.key} className="min-w-0 lg:basis-0" style={{ flexGrow: stage.grow }}>
                                <Reveal delay={index * 90} className="flex h-full flex-col">
                                    <div className={`stage-bar flex min-h-24 items-start p-5 lg:h-[22svh] lg:min-h-40 ${stage.className}`}>
                                        <p className="text-[clamp(1.25rem,1rem+1vw,1.875rem)] leading-tight tracking-tight">{t(`how.stages.${stage.key}.time`)}</p>
                                    </div>
                                    <p className="mt-4 max-w-[26ch] pb-6 lg:pb-0">{t(`how.stages.${stage.key}.text`)}</p>
                                </Reveal>
                            </li>
                        ))}
                    </ol>
                </section>

                {/* Lo vivo de la página: escribe el nombre y mira tu enlace, tu QR y tu página */}
                <div className="landing-gap">
                    <NameShowcase siteUrl={getSiteUrl()} />
                </div>

                {/* Hecho para Tijuana: todo cuelga de un eje, con las fotos en el margen */}
                <section id="tijuana" aria-labelledby="tijuana-title" className="landing-wrap landing-gap scroll-mt-4">
                    <div className="lg:grid lg:grid-cols-12 lg:gap-x-6">
                        <Reveal as="h2" className="landing-head lg:col-span-8 lg:col-start-5">
                            <span id="tijuana-title">{t("tijuana.title")}</span>
                        </Reveal>
                    </div>
                    <ul className="mt-16 space-y-20 lg:mt-24 lg:space-y-28">
                        {ROWS.map((row, index) => (
                            <li key={row.key} className="grid gap-6 lg:grid-cols-12 lg:gap-x-6">
                                <Reveal className="lg:col-span-4 lg:col-start-5">
                                    <h3 className="text-[clamp(1.625rem,1.2rem+1.5vw,2.75rem)] leading-tight tracking-tight">{t(`tijuana.rows.${row.key}.title`)}</h3>
                                    <p className="mt-3 max-w-[34ch]">{t(`tijuana.rows.${row.key}.text`)}</p>
                                </Reveal>
                                <Reveal
                                    delay={90}
                                    className={`lg:col-span-4 lg:col-start-9 ${index % 3 === 1 ? "justify-self-end" : index % 3 === 2 ? "justify-self-start lg:justify-self-end" : "lg:justify-self-end"} ${row.frame} relative overflow-hidden bg-(--brand-surface)`}
                                >
                                    <Image
                                        src={row.src}
                                        alt={t(`tijuana.rows.${row.key}.alt`)}
                                        fill
                                        sizes="(min-width: 1024px) 460px, 90vw"
                                        className={`landing-photo object-cover ${row.position}`}
                                    />
                                </Reveal>
                            </li>
                        ))}
                    </ul>
                </section>

                {/* Precio: toda la oferta es una frase, con la cifra como un bloque dentro de la línea */}
                <section id="precio" aria-labelledby="pricing-title" className="landing-gap scroll-mt-4 bg-(--brand-sand)">
                    <div className="landing-wrap flex min-h-[80svh] flex-col justify-center py-[clamp(5rem,10vw,9rem)]">
                        <h2 id="pricing-title" className="landing-display landing-display-2">
                            <span className="sr-only">{t("pricing.title")}: </span>
                            <Reveal as="span" className="block">
                                {t("pricing.lineA")}
                            </Reveal>
                            <Reveal as="span" delay={90} className="block">
                                <span className="price-block tabular">{basicPrice}</span> {t("pricing.lineB")}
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

                {/* Preguntas: título ancho y las preguntas sangradas debajo */}
                <section id="preguntas" aria-labelledby="faq-title" className="landing-wrap landing-gap scroll-mt-4">
                    <Reveal as="h2" className="landing-head">
                        <span id="faq-title">{t("faq.title")}</span>
                    </Reveal>
                    <div className="mt-14 space-y-2 lg:ml-[calc(4/12*100%)] lg:mt-20">
                        {FAQ_KEYS.map((key, index) => (
                            <Reveal key={key} delay={Math.min(index, 4) * 60}>
                                <details className="faq-item group -mx-5 px-5 py-4 transition-colors duration-200 open:bg-(--brand-surface) sm:-mx-6 sm:px-6">
                                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 text-[clamp(1.1875rem,1rem+0.5vw,1.5rem)] leading-snug [&::-webkit-details-marker]:hidden">
                                        {t(`faq.items.${key}.q`)}
                                        <ChevronDown size={22} strokeWidth={2} aria-hidden="true" className="shrink-0 transition-transform duration-200 group-open:rotate-180" />
                                    </summary>
                                    <p className="max-w-[52ch] pb-2 pt-3">{t(`faq.items.${key}.a`)}</p>
                                </details>
                            </Reveal>
                        ))}
                    </div>
                </section>

                {/* Cierre: los colores se invierten y la frase del inicio regresa */}
                <section aria-labelledby="cta-title" className="landing-gap bg-(--brand-field) text-(--brand-field-ink)">
                    <div className="landing-wrap flex min-h-[80svh] flex-col justify-between gap-16 py-[clamp(4rem,10vw,8rem)]">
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

            {/* Pie: enlaces, créditos y el nombre a todo lo ancho, cortado por el borde */}
            <footer className="overflow-hidden bg-(--brand-field) text-(--brand-field-ink)">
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
                    <p className="mt-5 max-w-[110ch] leading-relaxed">
                        {t("footer.credits")}:{" "}
                        {CREDITS.map((credit, index) => (
                            <span key={credit.url}>
                                <a href={credit.url} className="text-(--brand-field-ink) underline underline-offset-2" rel="noopener noreferrer" target="_blank">
                                    “{credit.title}”
                                </a>{" "}
                                {credit.author},{" "}
                                <a href={credit.licenceUrl} className="underline underline-offset-2" rel="noopener noreferrer" target="_blank">
                                    {credit.licence}
                                </a>
                                {index < CREDITS.length - 1 ? "; " : ", Wikimedia Commons."}
                            </span>
                        ))}
                    </p>
                </div>
                <p aria-hidden="true" className="footer-name">
                    Snipo
                </p>
            </footer>
        </div>
    );
}
