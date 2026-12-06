"use client";

import { useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import BrandMark from "@/[locale]/components/BrandMark";
import LocaleSwitch from "@/[locale]/components/LocaleSwitch";
import { Link } from "../../../../i18n/routing";

type Props = {
    links: { href: string; label: string }[];
    loginLabel: string;
    startLabel: string;
};

// Barra fija y delgada. El botón de registro solo aparece al dejar atrás el inicio,
// para que arriba haya un único "Crear mi barbería".
export default function LandingNav({ links, loginLabel, startLabel }: Props) {
    const { scrollY } = useScroll();
    const [scrolled, setScrolled] = useState(false);
    const [showStart, setShowStart] = useState(false);

    useMotionValueEvent(scrollY, "change", (y) => {
        setScrolled(y > 8);
        setShowStart(y > window.innerHeight * 0.7);
    });

    return (
        <header
            className={`sticky top-0 z-40 transition-[background-color,backdrop-filter] duration-300 ${scrolled ? "bg-(--brand-bg)/85 backdrop-blur-md" : "bg-transparent"}`}
        >
            <div className="landing-wrap flex h-16 items-center justify-between gap-4">
                <BrandMark iconClassName="h-8 w-8 bg-(--brand-ink) text-(--brand-paper)" iconSize={16} />
                <nav aria-label="Principal" className="flex items-center gap-4 whitespace-nowrap text-[0.9375rem] lg:gap-6">
                    {links.map((link) => (
                        <a key={link.href} href={link.href} className="nav-link hidden lg:inline">
                            {link.label}
                        </a>
                    ))}
                    <LocaleSwitch className="-mx-2" />
                    <Link href="/login" className={`nav-link ${showStart ? "hidden sm:inline" : ""}`}>
                        {loginLabel}
                    </Link>
                    <AnimatePresence initial={false}>
                        {showStart ? (
                            <motion.span
                                key="start"
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
                            >
                                <Link
                                    href="/register?intent=owner"
                                    className="inline-flex min-h-10 items-center bg-(--brand-ink) px-4 text-[0.875rem] font-semibold text-(--brand-paper) transition-[opacity,transform] duration-150 hover:opacity-90 active:translate-y-px"
                                >
                                    {startLabel}
                                </Link>
                            </motion.span>
                        ) : null}
                    </AnimatePresence>
                </nav>
            </div>
        </header>
    );
}
