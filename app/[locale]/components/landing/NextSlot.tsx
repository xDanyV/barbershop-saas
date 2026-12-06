"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";

// Horario de la barbería de ejemplo: de 10:00 a 20:00, con citas cada media hora
const OPEN = 10 * 60;
const CLOSE = 20 * 60;
// Saltos entre las horas que se muestran, para que parezcan huecos libres y no una lista seguida
const STEPS = [0, 1, 3, 4, 6];

function format(minutes: number) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Las siguientes horas libres según el reloj del visitante; fuera de horario, las de la mañana
export function upcomingSlots(now: Date) {
    let start = Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 30) * 30;
    if (start < OPEN || start >= CLOSE) start = OPEN;
    const slots = STEPS.map((step) => start + step * 30).filter((m) => m < CLOSE);
    return (slots.length > 1 ? slots : STEPS.map((step) => OPEN + step * 30)).map(format);
}

// Una hora de la página de reservas metida en la frase del inicio. Va pasando por las siguientes horas libres;
// antes de que cargue el script muestra una hora fija para que la frase nunca quede incompleta.
export default function NextSlot() {
    const t = useTranslations("Landing.hero");
    const reduce = useReducedMotion();
    const [slots, setSlots] = useState(["11:30 AM"]);
    const [index, setIndex] = useState(0);

    useEffect(() => {
        const refresh = () => setSlots(upcomingSlots(new Date()));
        refresh();
        const clock = window.setInterval(refresh, 60_000);
        return () => window.clearInterval(clock);
    }, []);

    useEffect(() => {
        if (reduce || slots.length < 2) return;
        const timer = window.setInterval(() => setIndex((i) => (i + 1) % slots.length), 2600);
        return () => window.clearInterval(timer);
    }, [reduce, slots.length]);

    const time = slots[index % slots.length];

    return (
        <span data-ui className="next-slot" aria-label={t("slotLabel", { time: slots[0] })}>
            <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                    key={time}
                    aria-hidden="true"
                    className="tabular"
                    initial={{ y: "1.6em", opacity: 0 }}
                    animate={{ y: "0em", opacity: 1 }}
                    exit={{ y: "-1.6em", opacity: 0 }}
                    transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                >
                    {time}
                </motion.span>
            </AnimatePresence>
        </span>
    );
}
