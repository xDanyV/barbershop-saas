import { prisma } from "@/lib/prisma";
import { createSlug, isReservedSlug } from "@/lib/slug-text";

export { businessPath, createSlug, extractBusinessSlug, isReservedSlug } from "@/lib/slug-text";

// Una sola consulta en lugar de probar slug-1, slug-2... uno por uno
export async function generateUniqueBusinessSlug(name: string) {
    const baseSlug = createSlug(name) || "negocio";

    const taken = await prisma.business.findMany({
        where: { slug: { startsWith: baseSlug } },
        select: { slug: true },
    });
    const takenSlugs = new Set(taken.map((b) => b.slug));

    // Un nombre de página de la app cuenta como ocupado: "login" pasa a "login-1"
    if (!takenSlugs.has(baseSlug) && !isReservedSlug(baseSlug)) return baseSlug;

    let counter = 1;
    while (takenSlugs.has(`${baseSlug}-${counter}`)) counter++;

    return `${baseSlug}-${counter}`;
}
