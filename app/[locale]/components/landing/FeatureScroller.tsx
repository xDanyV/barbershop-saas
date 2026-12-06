"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

type Row = { key: string; src: string; position: string; title: string; text: string; alt: string };

type Props = { id: string; title: string; lead: string; rows: Row[] };

// "Hecho para México": las funciones pasan de lado mientras se baja la página, cada una con una foto de ciudad.
// En el teléfono (o con movimiento reducido) es una tira que se desliza con el dedo.
export default function FeatureScroller({ id, title, lead, rows }: Props) {
    const reduce = useReducedMotion();
    const [wide, setWide] = useState(false);
    const [distance, setDistance] = useState(0);
    const sectionRef = useRef<HTMLElement>(null);
    const trackRef = useRef<HTMLUListElement>(null);

    useEffect(() => {
        const query = window.matchMedia("(min-width: 1024px)");
        const update = () => setWide(query.matches);
        update();
        query.addEventListener("change", update);
        return () => query.removeEventListener("change", update);
    }, []);

    const pinned = wide && !reduce;

    // Cuánto tiene que viajar la tira para que la última tarjeta llegue al borde derecho
    useEffect(() => {
        const track = trackRef.current;
        if (!pinned || !track) return;
        const measure = () => setDistance(Math.max(0, track.scrollWidth - window.innerWidth));
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(track);
        window.addEventListener("resize", measure);
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, [pinned]);

    const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
    const x = useTransform(scrollYProgress, (p) => -p * distance);
    const progress = useTransform(scrollYProgress, [0, 1], [0.04, 1]);

    const header = (
        <div className="landing-wrap flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <h2 id={`${id}-title`} className="landing-head">
                {title}
            </h2>
            <p className="max-w-[36ch] text-(length:--step-lead) leading-snug">{lead}</p>
        </div>
    );

    const cards = rows.map((row, index) => (
        <li key={row.key} className="feature-card w-[min(78vw,420px)] shrink-0 snap-start lg:w-[clamp(320px,32vw,480px)]">
            <div className="relative aspect-4/5 overflow-hidden rounded-2xl lg:aspect-auto lg:h-[min(42svh,440px)] bg-(--brand-surface)">
                <Image src={row.src} alt={row.alt} fill sizes="(min-width: 1024px) 480px, 78vw" className={`landing-photo object-cover ${row.position}`} />
                <span className="tabular absolute left-4 top-4 rounded-full bg-(--brand-paper) px-3 py-1 text-(length:--step-small) font-semibold">
                    {String(index + 1).padStart(2, "0")}
                </span>
            </div>
            <h3 className="mt-5 text-[clamp(1.5rem,1.2rem+1vw,2.125rem)] leading-tight tracking-tight">{row.title}</h3>
            <p className="mt-2 max-w-[34ch]">{row.text}</p>
        </li>
    ));

    if (!pinned) {
        return (
            <section ref={sectionRef} id={id} aria-labelledby={`${id}-title`} className="landing-gap scroll-mt-16">
                {header}
                <ul
                    ref={trackRef}
                    className="scroll-strip mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-[clamp(1.25rem,3.2vw,3rem)] pb-4 scroll-px-[clamp(1.25rem,3.2vw,3rem)]"
                >
                    {cards}
                </ul>
            </section>
        );
    }

    return (
        <section
            ref={sectionRef}
            id={id}
            aria-labelledby={`${id}-title`}
            className="landing-gap relative"
            style={{ height: `calc(100svh + ${distance}px)` }}
        >
            <div className="sticky top-0 flex h-svh flex-col justify-center gap-10 overflow-hidden pt-16">
                {header}
                <motion.ul ref={trackRef} style={{ x }} className="flex w-max gap-6 px-[clamp(1.25rem,3.2vw,3rem)]">
                    {cards}
                </motion.ul>
                <div className="landing-wrap w-full">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-(--brand-surface)">
                        <motion.div style={{ scaleX: progress }} className="h-full origin-left bg-(--brand-accent)" />
                    </div>
                </div>
            </div>
        </section>
    );
}
