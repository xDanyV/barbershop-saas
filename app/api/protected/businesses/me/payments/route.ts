import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { errorResponse } from "@/lib/errors";
import { requireOwnerAuth } from "@/lib/api/auth";
import { getBusinessPayments } from "@/lib/services/billing.service";
import { getAutoBillingState } from "@/lib/services/subscription.service";

// Historial de pagos del negocio activo del dueño, cómo pagar y su renovación automática
export async function GET(request: NextRequest) {
    try {
        const { businessId } = requireOwnerAuth(request);

        const [payments, settings, autoBilling] = await Promise.all([
            getBusinessPayments(businessId),
            prisma.systemSettings.findUnique({
                where: { id: "global" },
                select: { paymentInstructions: true },
            }),
            getAutoBillingState(businessId),
        ]);

        return NextResponse.json({
            payments,
            instructions: settings?.paymentInstructions ?? null,
            autoBilling,
        });
    } catch (error) {
        return errorResponse(error, "Get owner payments error");
    }
}
