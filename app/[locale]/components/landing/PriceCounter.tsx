"use client";

import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";

// La cifra del precio sube de cero cuando entra en pantalla. Sin JavaScript se ve la cifra final.
export default function PriceCounter({ value }: { value: number }) {
    const ref = useRef<HTMLSpanElement>(null);
    const armed = useRef(false);
    const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
    const reduce = useReducedMotion();

    // Solo se pone en cero si la cifra todavía está fuera de pantalla
    useEffect(() => {
        const element = ref.current;
        if (reduce || !element || element.getBoundingClientRect().top < window.innerHeight) return;
        element.textContent = "$0";
        armed.current = true;
    }, [reduce]);

    useEffect(() => {
        const element = ref.current;
        if (!armed.current || !inView || !element) return;
        const controls = animate(0, value, {
            duration: 1.1,
            ease: [0.16, 1, 0.3, 1],
            onUpdate: (v) => {
                element.textContent = `$${Math.round(v)}`;
            },
        });
        return () => controls.stop();
    }, [inView, value]);

    return (
        <span ref={ref} className="price-block tabular">
            ${value}
        </span>
    );
}
