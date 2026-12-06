import { prisma } from "@/lib/prisma";
import { createSlug } from "@/lib/slug-text";

export { createSlug, extractBusinessSlug } from "@/lib/slug-text";

// Una sola consulta en lugar de probar slug-1, slug-2... uno por uno
export async function generateUniqueBusinessSlug(name: string) {
    const baseSlug = createSlug(name) || "negocio";

    const taken = await prisma.business.findMany({
        where: { slug: { startsWith: baseSlug } },
        select: { slug: true },
    });
    const takenSlugs = new Set(taken.map((b) => b.slug));

    if (!takenSlugs.has(baseSlug)) return baseSlug;

    let counter = 1;
    while (takenSlugs.has(`${baseSlug}-${counter}`)) counter++;

    return `${baseSlug}-${counter}`;
}
