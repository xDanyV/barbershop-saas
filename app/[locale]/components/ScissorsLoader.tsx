type Props = {
    // Texto para lectores de pantalla y, si visibleLabel, también en pantalla
    label: string;
    visibleLabel?: boolean;
    // Alto en píxeles; el ancho es 1.5 veces, por la línea que van cortando
    size?: number;
    className?: string;
};

// Carga de la app: unas tijeras que cortan en bucle una línea punteada que avanza hacia ellas.
// Las dos hojas giran sobre el mismo eje; con movimiento reducido solo laten suavemente.
export default function ScissorsLoader({ label, visibleLabel = false, size = 40, className = "" }: Props) {
    return (
        <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-3 ${className}`}>
            <svg
                width={size * 1.5}
                height={size}
                viewBox="0 0 36 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="scissors-loader overflow-visible"
            >
                {/* La línea por cortar, delante de las puntas */}
                <path className="scissors-line" d="M25.5 12H35" strokeWidth="1.25" opacity="0.45" />
                <g className="scissors-body">
                    {/* Dibujadas cerradas: cada hoja va del eje a la punta y su mango sale al lado contrario.
                        Al girar, las puntas se separan y los mangos también, como unas tijeras reales. */}
                    <g className="scissors-blade-a">
                        <path d="M12 12H24" />
                        <path d="M12 12 7.32 14.34" />
                        <circle cx="5" cy="15.5" r="2.6" />
                    </g>
                    <g className="scissors-blade-b">
                        <path d="M12 12H24" />
                        <path d="M12 12 7.32 9.66" />
                        <circle cx="5" cy="8.5" r="2.6" />
                    </g>
                    {/* Tornillo del eje */}
                    <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
                </g>
            </svg>
            {visibleLabel ? <p className="text-sm font-semibold">{label}</p> : <span className="sr-only">{label}</span>}
        </div>
    );
}
