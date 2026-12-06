import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { errorResponse } from "@/lib/errors";
import { requireOwnerAuth } from "@/lib/api/auth";
import { getBusinessPayments } from "@/lib/services/billing.service";
import { getAutoBillingState, reconcileAutoBilling } from "@/lib/services/subscription.service";

// Historial de pagos del negocio activo del dueño, cómo pagar y su renovación automática
export async function GET(request: NextRequest) {
    try {
        const { businessId } = requireOwnerAuth(request);

        // Si ya toca un cobro automático y su aviso no ha llegado, se busca en Mercado Pago antes de mostrar
        const due = await prisma.businessSubscription.findFirst({
            where: { businessId, provider: "MERCADO_PAGO", currentPeriodEnd: { lt: new Date(Date.now() + 24 * 60 * 60 * 1000) } },
            select: { id: true },
        });
        const reconciled = due
            ? await reconcileAutoBilling(businessId).catch((error) => {
                console.error("Reconcile auto billing error:", error);
                return 0;
            })
            : 0;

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
            // La pantalla vuelve a pedir el estado de la membresía si llegó un cobro
            reconciled,
        });
    } catch (error) {
        return errorResponse(error, "Get owner payments error");
    }
}
