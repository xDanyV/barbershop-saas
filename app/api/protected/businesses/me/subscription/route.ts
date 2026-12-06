import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { requireOwnerAuth } from "@/lib/api/auth";
import { parseJsonBody } from "@/lib/api/validation";
import { autoBillingSchema } from "@/lib/validations/schemas";
import { cancelAutoBilling, getAutoBillingState, startAutoBilling } from "@/lib/services/subscription.service";

// Renovación automática de la membresía del negocio activo del dueño
export async function GET(request: NextRequest) {
    try {
        const { businessId } = requireOwnerAuth(request);
        return NextResponse.json(await getAutoBillingState(businessId));
    } catch (error) {
        return errorResponse(error, "Get auto billing error");
    }
}

// Guarda la tarjeta (o la cambia) y enciende la renovación automática
export async function POST(request: NextRequest) {
    try {
        const { businessId, userId } = requireOwnerAuth(request);
        const { cardToken, email, paymentMethodId } = await parseJsonBody(request, autoBillingSchema);

        const state = await startAutoBilling({ businessId, userId, cardTokenId: cardToken, payerEmail: email, paymentMethodId });
        return NextResponse.json(state);
    } catch (error) {
        return errorResponse(error, "Start auto billing error");
    }
}

// Apaga la renovación automática
export async function DELETE(request: NextRequest) {
    try {
        const { businessId, userId } = requireOwnerAuth(request);
        return NextResponse.json(await cancelAutoBilling(businessId, userId));
    } catch (error) {
        return errorResponse(error, "Cancel auto billing error");
    }
}
