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
    const lastSegment = segments[segments.length - 1] ?? rawValue;

    return createSlug(lastSegment);
}
