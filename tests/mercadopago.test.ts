import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyWebhookSignature } from "@/lib/mercadopago";

const SECRET = "clave-de-prueba";

function sign(manifest: string, secret = SECRET) {
    return createHmac("sha256", secret).update(manifest).digest("hex");
}

describe("firma de los avisos de Mercado Pago", () => {
    it("acepta un aviso firmado con la clave del webhook", () => {
        const v1 = sign("id:123456;request-id:req-1;ts:1704908010;");
        expect(
            verifyWebhookSignature({ signature: `ts=1704908010,v1=${v1}`, requestId: "req-1", dataId: "123456", secret: SECRET })
        ).toBe(true);
    });

    it("firma los ids alfanuméricos en minúsculas", () => {
        const v1 = sign("id:2c938084abc;request-id:req-2;ts:1704908010;");
        expect(
            verifyWebhookSignature({ signature: `ts=1704908010,v1=${v1}`, requestId: "req-2", dataId: "2C938084ABC", secret: SECRET })
        ).toBe(true);
    });

    it("omite las partes que no llegan", () => {
        const v1 = sign("id:99;ts:1704908010;");
        expect(verifyWebhookSignature({ signature: `ts=1704908010, v1=${v1}`, requestId: null, dataId: "99", secret: SECRET })).toBe(true);
    });

    it("rechaza otra clave, otro id o una firma incompleta", () => {
        const v1 = sign("id:123456;request-id:req-1;ts:1704908010;", "otra-clave");
        const good = sign("id:123456;request-id:req-1;ts:1704908010;");
        expect(verifyWebhookSignature({ signature: `ts=1704908010,v1=${v1}`, requestId: "req-1", dataId: "123456", secret: SECRET })).toBe(false);
        expect(verifyWebhookSignature({ signature: `ts=1704908010,v1=${good}`, requestId: "req-1", dataId: "999999", secret: SECRET })).toBe(false);
        expect(verifyWebhookSignature({ signature: `v1=${good}`, requestId: "req-1", dataId: "123456", secret: SECRET })).toBe(false);
        expect(verifyWebhookSignature({ signature: null, requestId: "req-1", dataId: "123456", secret: SECRET })).toBe(false);
        expect(verifyWebhookSignature({ signature: "ts=1,v1=zz", requestId: null, dataId: null, secret: SECRET })).toBe(false);
    });
});
