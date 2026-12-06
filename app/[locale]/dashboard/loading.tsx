import { useTranslations } from "next-intl";
import ScissorsLoader from "@/[locale]/components/ScissorsLoader";

// Mientras carga la pantalla: las tijeras de la marca, con el mismo alto que ocupa el contenido
export default function DashboardLoading() {
    const t = useTranslations("States");

    return <ScissorsLoader label={t("loading")} visibleLabel className="min-h-[60vh] text-[#0f2733]" />;
}
