"use client";

import { motion } from "framer-motion";

const LETTERS = ["S", "n", "i", "p", "o"];

// El nombre completo a todo lo ancho del pie, con un punto naranja; las letras suben una tras otra al llegar
export default function FooterName() {
    return (
        <p aria-hidden="true" className="footer-name flex">
            {LETTERS.map((letter, index) => (
                <motion.span
                    key={index}
                    className="inline-block"
                    initial={{ y: "70%", opacity: 0 }}
                    whileInView={{ y: "0%", opacity: 1 }}
                    viewport={{ once: true, margin: "0px 0px -5% 0px" }}
                    transition={{ duration: 0.9, delay: index * 0.07, ease: [0.16, 1, 0.3, 1] }}
                >
                    {letter}
                </motion.span>
            ))}
            <motion.span
                className="inline-block text-(--brand-accent)"
                initial={{ scale: 0, opacity: 0 }}
                whileInView={{ scale: 1, opacity: 1 }}
                viewport={{ once: true, margin: "0px 0px -5% 0px" }}
                transition={{ duration: 0.5, delay: LETTERS.length * 0.07 + 0.2, ease: [0.34, 1.56, 0.64, 1] }}
            >
                .
            </motion.span>
        </p>
    );
}
