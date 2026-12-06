import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getTranslations } from "next-intl/server";
import { getPublicBusinessPage } from "@/lib/cache/business-pages";
import { BRAND_DOMAIN, BRAND_NAME } from "@/lib/brand";
import { businessPath } from "@/lib/slug-text";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = BRAND_NAME;

type Props = { params: Promise<{ locale: string; slug: string }> };

const NAVY = "#0f2733";
const PAPER = "#f1f3f2";
const MUTED = "#a9b7bc";
const ACCENT = "#e8603a";
const SAND = "#e4dccb";

// Archivo en TTF o WOFF (la imagen no acepta woff2); si no se puede descargar se usa la letra por defecto
let fontsPromise: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 600 }[]> | null = null;

async function loadFont(weight: 400 | 600) {
    // Sin agente de navegador, Google Fonts responde con TTF
    const css = await fetch(`https://fonts.googleapis.com/css2?family=Archivo:wght@${weight}`).then((res) => res.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype|woff)'\)/)?.[1];
    if (!url) throw new Error("Archivo font not found");
    return fetch(url).then((res) => res.arrayBuffer());
}

function getFonts() {
    fontsPromise ??= Promise.all([loadFont(400), loadFont(600)])
        .then(([regular, semibold]) => [
            { name: "Archivo", data: regular, weight: 400 as const },
            { name: "Archivo", data: semibold, weight: 600 as const },
        ])
        .catch((error) => {
            console.error("OG font error:", error);
            fontsPromise = null;
            return [];
        });
    return fontsPromise;
}

// Las fotos subidas son WebP, que el generador no lee: se pasan a JPG del tamaño exacto del hueco
async function loadPhoto(url: string | null | undefined, width: number, height: number, fit: "cover" | "contain") {
    if (!url) return null;
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) return null;
        const input = Buffer.from(await res.arrayBuffer());
        const output = await sharp(input)
            .resize(width, height, { fit, background: SAND })
            .flatten({ background: SAND })
            .jpeg({ quality: 82 })
            .toBuffer();
        return `data:image/jpeg;base64,${output.toString("base64")}`;
    } catch (error) {
        console.error("OG photo error:", error);
        return null;
    }
}

// Vista previa al compartir el enlace de una barbería (WhatsApp, Facebook, Instagram):
// nombre grande, calificación, dirección, su foto y el enlace corto
export default async function Image({ params }: Props) {
    const { locale, slug } = await params;
    const [business, fonts, t] = await Promise.all([
        getPublicBusinessPage(slug),
        getFonts(),
        getTranslations({ locale, namespace: "BusinessPage.meta" }),
    ]);

    const name = business?.name ?? BRAND_NAME;
    // La portada llena el lado derecho; sin portada va el logo centrado; sin ninguno, las iniciales
    const cover = await loadPhoto(business?.coverUrl, 430, 630, "cover");
    const logo = cover ? null : await loadPhoto(business?.logoUrl, 260, 260, "contain");
    const rating = business?.rating;
    const nameSize = name.length > 28 ? 64 : name.length > 18 ? 80 : 96;
    const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase())
        .join("");

    return new ImageResponse(
        (
            <div style={{ width: "100%", height: "100%", display: "flex", background: NAVY, color: PAPER, fontFamily: "Archivo" }}>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 56px 60px 64px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 16, color: MUTED, fontSize: 30 }}>
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={SAND} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="6" cy="6" r="3" />
                            <path d="M8.12 8.12 12 12" />
                            <path d="M20 4 8.12 15.88" />
                            <circle cx="6" cy="18" r="3" />
                            <path d="M14.8 14.8 20 20" />
                        </svg>
                        {BRAND_NAME}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                        <div style={{ fontSize: nameSize, fontWeight: 600, lineHeight: 1.02, letterSpacing: -2 }}>{name}</div>
                        {rating && rating.count > 0 ? (
                            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 32 }}>
                                <svg width="30" height="30" viewBox="0 0 24 24" fill={ACCENT}>
                                    <path d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z" />
                                </svg>
                                <span style={{ fontWeight: 600 }}>{rating.average.toFixed(1)}</span>
                                <span style={{ color: MUTED }}>· {t("shareReviews", { count: rating.count })}</span>
                            </div>
                        ) : null}
                        {business?.address ? <div style={{ fontSize: 30, color: MUTED, lineHeight: 1.3 }}>{business.address.slice(0, 60)}</div> : null}
                    </div>

                    <div style={{ display: "flex" }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center", background: ACCENT, color: NAVY, padding: "16px 26px", borderRadius: 14, fontSize: 30 }}>
                            <span>{t("shareCta")}</span>
                            <span style={{ fontWeight: 600 }}>{business ? `${BRAND_DOMAIN}${businessPath(business.slug)}` : BRAND_DOMAIN}</span>
                        </div>
                    </div>
                </div>

                <div style={{ width: 430, display: "flex", alignItems: "center", justifyContent: "center", background: SAND }}>
                    {cover ? (
                         
                        <img src={cover} alt="" width={430} height={630} style={{ width: 430, height: 630, objectFit: "cover" }} />
                    ) : logo ? (
                         
                        <img src={logo} alt="" width={260} height={260} style={{ width: 260, height: 260, objectFit: "contain", borderRadius: 24 }} />
                    ) : (
                        <div style={{ fontSize: 160, fontWeight: 600, color: NAVY, letterSpacing: -4 }}>{initials}</div>
                    )}
                </div>
            </div>
        ),
        { ...size, fonts: fonts.length ? fonts : undefined }
    );
}
