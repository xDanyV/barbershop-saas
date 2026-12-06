// Funciones de texto para slugs, sin base de datos: también se usan en el navegador (landing)

export function createSlug(value: string) {
    return value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/ñ/g, "n")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
}

// Acepta un slug, una ruta o la URL completa de la página del negocio (p. ej. el enlace del QR)
export function extractBusinessSlug(value: string) {
    let rawValue = value.trim();

    try {
        rawValue = new URL(rawValue).pathname;
    } catch {
        // No es una URL completa: se usa como texto o ruta
    }

    const segments = rawValue.split("/").filter(Boolean);
    // El enlace de reservas termina en /book: el slug es el segmento anterior
    if (segments.length > 1 && segments[segments.length - 1] === "book") segments.pop();
    const lastSegment = segments[segments.length - 1] ?? rawValue;

    return createSlug(lastSegment);
}

// Primeros segmentos de ruta que ya usa la app: una barbería nunca puede tener uno de estos slugs,
// porque su enlace corto (snipo.mx/<slug>) chocaría con esa página
export const RESERVED_SLUGS = new Set([
    "es", "en", "api", "business", "dashboard", "login", "register", "forgot-password", "reset-password",
    "privacy", "terms", "maintenance", "coming-soon", "unavailable", "icons", "fonts", "robots", "sitemap",
    "manifest", "og", "admin", "app", "www", "static", "help", "support", "soporte", "ayuda", "precio", "pricing",
]);

export function isReservedSlug(slug: string) {
    return RESERVED_SLUGS.has(slug);
}

// Ruta corta y pública de una barbería: "/mi-barberia" o "/mi-barberia/book"
export function businessPath(slug: string, page: "" | "book" = "") {
    return page ? `/${slug}/${page}` : `/${slug}`;
}

// Reconoce un enlace corto: "/mi-barberia", "/en/mi-barberia" o "/mi-barberia/book".
// Devuelve null si la ruta es de otra página de la app.
export function matchShortBusinessPath(pathname: string) {
    const match = pathname.match(/^\/(?:(es|en)\/)?([a-z0-9]+(?:-[a-z0-9]+)*)(\/book)?\/?$/);
    if (!match) return null;
    const [, locale, slug, book] = match;
    if (isReservedSlug(slug)) return null;
    return { locale: (locale ?? null) as "es" | "en" | null, slug, book: Boolean(book) };
}
