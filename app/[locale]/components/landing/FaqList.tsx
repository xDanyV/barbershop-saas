"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";

// Preguntas en una columna centrada; se abre una a la vez y la respuesta se despliega con suavidad
export default function FaqList({ items }: { items: { q: string; a: string }[] }) {
    const [open, setOpen] = useState<number | null>(0);
    const baseId = useId();

    return (
        <ul className="space-y-3">
            {items.map((item, index) => {
                const isOpen = open === index;
                const panelId = `${baseId}-${index}`;
                return (
                    <motion.li
                        key={item.q}
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "0px 0px -8% 0px" }}
                        transition={{ duration: 0.5, delay: Math.min(index, 4) * 0.06, ease: [0.16, 1, 0.3, 1] }}
                        className={`rounded-2xl transition-colors duration-300 ${isOpen ? "bg-(--brand-paper)" : "bg-(--brand-surface) hover:bg-[#dde3e1]"}`}
                    >
                        <h3>
                            <button
                                type="button"
                                aria-expanded={isOpen}
                                aria-controls={panelId}
                                onClick={() => setOpen(isOpen ? null : index)}
                                className="flex min-h-16 w-full items-center justify-between gap-6 px-6 py-4 text-left text-[clamp(1.125rem,1rem+0.4vw,1.375rem)] leading-snug"
                            >
                                {item.q}
                                <Plus
                                    size={22}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                    className={`shrink-0 transition-transform duration-300 ${isOpen ? "rotate-45 text-(--brand-accent)" : ""}`}
                                />
                            </button>
                        </h3>
                        <AnimatePresence initial={false}>
                            {isOpen ? (
                                <motion.div
                                    id={panelId}
                                    key="panel"
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
                                    className="overflow-hidden"
                                >
                                    <p className="max-w-[60ch] px-6 pb-6">{item.a}</p>
                                </motion.div>
                            ) : null}
                        </AnimatePresence>
                    </motion.li>
                );
            })}
        </ul>
    );
}
