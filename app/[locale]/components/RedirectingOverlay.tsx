import ScissorsLoader from "@/[locale]/components/ScissorsLoader";

// Cubre la pantalla mientras el navegador abre el panel tras iniciar sesión o registrarse:
// así no parece que la app se congeló entre el clic y la página nueva
export default function RedirectingOverlay({ label }: { label: string }) {
    return (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-[#0f2733] text-[#f1f3f2]">
            <ScissorsLoader label={label} visibleLabel size={48} />
        </div>
    );
}
