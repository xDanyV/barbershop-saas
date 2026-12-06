"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";

// Formulario de tarjeta de Mercado Pago (Card Payment Brick). Los datos de la tarjeta van directo a
// Mercado Pago dentro de sus propios campos; Snipo solo recibe un token de un solo uso.
// El correo lo escribe el dueño: es el de sus recibos de Mercado Pago (en pruebas, el de la cuenta comprador).

type BrickFormData = {
    token: string;
    payment_method_id?: string;
    payer?: { email?: string };
};

type BrickController = { unmount: () => void };

type MercadoPagoInstance = {
    bricks: () => {
        create: (kind: "cardPayment", containerId: string, settings: Record<string, unknown>) => Promise<BrickController>;
    };
};

declare global {
    interface Window {
        MercadoPago?: new (publicKey: string, options?: { locale?: string }) => MercadoPagoInstance;
    }
}

const SDK_URL = "https://sdk.mercadopago.com/js/v2";
let sdkPromise: Promise<void> | null = null;

function loadSdk() {
    if (window.MercadoPago) return Promise.resolve();
    sdkPromise ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = SDK_URL;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => {
            sdkPromise = null;
            reject(new Error("Mercado Pago SDK failed to load"));
        };
        document.head.appendChild(script);
    });
    return sdkPromise;
}

export default function CardForm({
    amountCents,
    submitLabel,
    onSubmit,
}: {
    amountCents: number;
    submitLabel: string;
    // Debe lanzar un error con el texto a mostrar si el servidor rechaza la tarjeta
    onSubmit: (data: { cardToken: string; email: string; paymentMethodId: string | null }) => Promise<void>;
}) {
    const t = useTranslations("Billing.auto");
    const containerId = `card-brick-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
    const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
    const submitRef = useRef(onSubmit);

    useEffect(() => {
        submitRef.current = onSubmit;
    }, [onSubmit]);

    useEffect(() => {
        const publicKey = process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY;
        let controller: BrickController | null = null;
        let cancelled = false;

        if (!publicKey) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- sin llave no hay formulario que cargar
            setStatus("error");
            return;
        }

        loadSdk()
            .then(async () => {
                if (cancelled || !window.MercadoPago) return;
                const mp = new window.MercadoPago(publicKey, { locale: "es-MX" });
                const created = await mp.bricks().create("cardPayment", containerId, {
                    initialization: {
                        amount: amountCents / 100,
                    },
                    customization: {
                        paymentMethods: { maxInstallments: 1, minInstallments: 1 },
                        visual: {
                            hideFormTitle: true,
                            texts: { formSubmit: submitLabel },
                            style: {
                                theme: "default",
                                customVariables: {
                                    baseColor: "#0f2733",
                                    borderRadiusSmall: "0px",
                                    borderRadiusMedium: "0px",
                                    borderRadiusLarge: "0px",
                                    borderRadiusFull: "0px",
                                },
                            },
                        },
                    },
                    callbacks: {
                        onReady: () => !cancelled && setStatus("ready"),
                        onError: (error: unknown) => console.error("Card form error:", error),
                        onSubmit: (formData: BrickFormData) =>
                            submitRef.current({
                                cardToken: formData.token,
                                email: formData.payer?.email ?? "",
                                paymentMethodId: formData.payment_method_id ?? null,
                            }),
                    },
                });
                if (cancelled) created.unmount();
                else controller = created;
            })
            .catch((error) => {
                console.error(error);
                if (!cancelled) setStatus("error");
            });

        return () => {
            cancelled = true;
            controller?.unmount();
        };
    }, [amountCents, submitLabel, containerId]);

    return (
        <div>
            {status === "loading" && <p className="py-4 text-(--brand-muted)">{t("loadingForm")}</p>}
            {status === "error" && <p className="py-4 font-semibold text-[#b8431f]">{t("formError")}</p>}
            <div id={containerId} />
            <p className="mt-2 text-(length:--step-small) text-(--brand-muted)">{t("secureNote")}</p>
        </div>
    );
}
