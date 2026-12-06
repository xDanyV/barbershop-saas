import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import PendingApproval from "@/[locale]/components/barber/PendingApproval";
import TeamBarberSelector from "./components/TeamBarberSelector";
import BarberSetupNotice from "./components/BarberSetupNotice";

export default async function BarberDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const headerList = await headers();
    const status = headerList.get("x-barber-status");
    const role = headerList.get("x-user-role");
    const barberId = headerList.get("x-barber-id");
    const isApproved = status === "APPROVED" || role === "ADMIN";
    const userId = headerList.get("x-user-id");
    const businessId = headerList.get("x-business-id");

    // El equipo se lee aquí, con la página: el selector aparece desde el inicio y no empuja el contenido después
    const team =
        role === "OWNER" && businessId
            ? (
                  await prisma.barber.findMany({
                      where: { businessId, status: "APPROVED", active: true },
                      select: { id: true, userId: true, user: { select: { name: true } } },
                      orderBy: { createdAt: "asc" },
                  })
              ).map((barber) => ({ id: barber.id, name: barber.user.name, isSelf: barber.userId === userId }))
            : [];

    // Lo mismo para el aviso de perfil incompleto: llega con la página, sin aparecer después
    const setup =
        isApproved && barberId
            ? {
                  services: await prisma.service.count({ where: { barberId, active: true } }),
                  days: await prisma.availability.count({ where: { barberId } }),
              }
            : null;

    return (
        <>
            {!isApproved && <PendingApproval variant={status === "INACTIVE" ? "inactive" : "pending"} />}

            {role === "OWNER" && <TeamBarberSelector currentBarberId={barberId} team={team} />}

            {setup && <BarberSetupNotice initial={setup} />}

            <div className={!isApproved ? "blur-md pointer-events-none select-none" : ""}>
                {children}
            </div>
        </>
    );
}
