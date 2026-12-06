"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

// Horario de la barbería de ejemplo: de 10:00 a 20:00, con citas cada media hora
const OPEN = 10 * 60;
const CLOSE = 20 * 60;

// La siguiente media hora libre según el reloj de Tijuana; fuera de horario, la primera de la mañana
export function nextSlot(now: Date) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Tijuana", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);

    let minutes = Math.ceil((hour * 60 + minute + 1) / 30) * 30;
    if (minutes < OPEN || minutes >= CLOSE) minutes = OPEN;

    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Una hora de la página de reservas metida en la frase del inicio. Cambia con la hora real de Tijuana;
// antes de que cargue el script muestra una hora fija para que la frase nunca quede incompleta.
export default function NextSlot() {
    const t = useTranslations("Landing.hero");
    const [time, setTime] = useState("11:30 AM");

    useEffect(() => {
        const update = () => setTime(nextSlot(new Date()));
        update();
        const timer = window.setInterval(update, 60_000);
        return () => window.clearInterval(timer);
    }, []);

    return (
        <span data-ui className="next-slot" aria-label={t("slotLabel", { time })}>
            <span aria-hidden="true" className="tabular">{time}</span>
        </span>
    );
}
