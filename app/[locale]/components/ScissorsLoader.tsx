type Props = {
    // Texto para lectores de pantalla y, si visibleLabel, también en pantalla
    label: string;
    visibleLabel?: boolean;
    size?: number;
    className?: string;
};

// Carga de la app: unas tijeras que se abren y cierran en bucle.
// Las dos hojas giran sobre el mismo eje; con movimiento reducido solo laten suavemente.
export default function ScissorsLoader({ label, visibleLabel = false, size = 40, className = "" }: Props) {
    return (
        <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-3 ${className}`}>
            <svg
                width={size}
                height={size}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="scissors-loader"
            >
                {/* Hoja superior: anillo arriba a la izquierda, punta abajo a la derecha */}
                <g className="scissors-blade-a">
                    <circle cx="6" cy="6" r="3" />
                    <path d="M8.12 8.12 20 20" />
                </g>
                {/* Hoja inferior */}
                <g className="scissors-blade-b">
                    <circle cx="6" cy="18" r="3" />
                    <path d="M8.12 15.88 20 4" />
                </g>
            </svg>
            {visibleLabel ? <p className="text-sm font-semibold">{label}</p> : <span className="sr-only">{label}</span>}
        </div>
    );
}
