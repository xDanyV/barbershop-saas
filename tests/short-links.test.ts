import { describe, expect, it } from "vitest";
import { businessPath, extractBusinessSlug, isReservedSlug, matchShortBusinessPath } from "@/lib/slug-text";

describe("enlaces cortos de barberías", () => {
    it("arma la ruta corta de la página y de reservas", () => {
        expect(businessPath("barberia-prueba")).toBe("/barberia-prueba");
        expect(businessPath("barberia-prueba", "book")).toBe("/barberia-prueba/book");
    });

    it("reconoce el enlace corto con y sin idioma", () => {
        expect(matchShortBusinessPath("/barberia-prueba")).toEqual({ locale: null, slug: "barberia-prueba", book: false });
        expect(matchShortBusinessPath("/en/barberia-prueba")).toEqual({ locale: "en", slug: "barberia-prueba", book: false });
        expect(matchShortBusinessPath("/barberia-prueba/book/")).toEqual({ locale: null, slug: "barberia-prueba", book: true });
    });

    it("no toca las páginas de la app ni rutas largas", () => {
        for (const path of ["/", "/es", "/en", "/login", "/es/login", "/dashboard", "/api", "/privacy", "/es/business/x", "/es/dashboard/admin", "/Barberia", "/a--b"]) {
            expect(matchShortBusinessPath(path)).toBeNull();
        }
    });

    it("marca como reservados los nombres de páginas", () => {
        expect(isReservedSlug("login")).toBe(true);
        expect(isReservedSlug("barberia-prueba")).toBe(false);
    });

    it("saca el slug de un enlace corto o largo, también el de reservas", () => {
        expect(extractBusinessSlug("https://snipo.mx/barberia-prueba")).toBe("barberia-prueba");
        expect(extractBusinessSlug("https://snipo.mx/barberia-prueba/book")).toBe("barberia-prueba");
        expect(extractBusinessSlug("https://snipo.mx/es/business/barberia-prueba")).toBe("barberia-prueba");
    });
});
