import { NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { parseJsonBody } from "@/lib/api/validation";
import { requestPasswordResetSchema } from "@/lib/validations/schemas";
import { RATE_LIMITS, consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { emailEnabled, sendEmailLater } from "@/lib/email";
import { sendPasswordResetEmail } from "@/lib/notifications/emails";

// "¿Olvidaste tu contraseña?": manda el enlace al correo de la cuenta.
// La respuesta es la misma exista o no la cuenta, y el correo sale después de responder
// para que el tiempo de respuesta tampoco lo delate.
export async function POST(req: Request) {
    try {
        if (!emailEnabled()) throw new AppError("Email is not available.", 503, "EMAIL_DISABLED");

        await consumeRateLimit(`reset-request:ip:${getClientIp(req)}`, RATE_LIMITS.resetRequestIp);
        const { email, locale } = await parseJsonBody(req, requestPasswordResetSchema);
        await consumeRateLimit(`reset-request:email:${email}`, RATE_LIMITS.resetRequestEmail);

        sendEmailLater(() => sendPasswordResetEmail(email, locale));

        return NextResponse.json({ requested: true });
    } catch (error) {
        return errorResponse(error, "Password reset request error");
    }
}
