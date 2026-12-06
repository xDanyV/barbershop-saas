"use client";

import { useState } from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { CalendarClock, MessageCircle, MoreVertical, UserX, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useLocale, useTranslations } from "next-intl";
import { getWhatsAppUrl } from "@/[locale]/business/[slug]/lib/business-page.utils";
import BrandDialog, { brandPrimaryButton } from "@/[locale]/components/BrandDialog";
import RescheduleDialog from "@/[locale]/components/RescheduleDialog";
import { businessPath } from "@/lib/slug-text";

type AppointmentStatus = "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

type Appointment = {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  service: string;
  time: string;
  date: string;
  isWalkIn: boolean;
  status: AppointmentStatus;
  businessName: string;
  businessSlug: string;
};

type Props = {
  appointment: Appointment;
  onConfirm?: (id: string) => void;
  onChanged?: () => void;
};

const STATUS_STYLE: Record<AppointmentStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-emerald-100 text-emerald-700",
  COMPLETED: "bg-gray-100 text-gray-600",
  CANCELLED: "bg-red-100 text-red-700",
  NO_SHOW: "bg-red-100 text-red-700",
};

const menuItemClass = "flex min-h-11 w-full items-center gap-3 px-4 text-left data-focus:bg-gray-50";

export default function AppointmentCard({ appointment, onConfirm, onChanged }: Props) {
  const t = useTranslations("AppointmentCard");
  const tw = useTranslations("WhatsAppMessages");
  const locale = useLocale();
  const [status, setStatus] = useState<AppointmentStatus>(appointment.status);
  const [working, setWorking] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // Después de cancelar se ofrece avisarle al cliente antes de quitar la cita de la lista
  const [cancelled, setCancelled] = useState(false);

  const changeStatus = async (next: AppointmentStatus, failedMessage: string) => {
    setWorking(true);

    try {
      const res = await fetch(`/api/protected/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });

      if (!res.ok) toast.error(failedMessage);

      return res.ok;
    } catch {
      toast.error(t("errors.network"));
      return false;
    } finally {
      setWorking(false);
    }
  };

  const confirm = async () => {
    if (!(await changeStatus("CONFIRMED", t("errors.confirmFailed")))) return;

    setStatus("CONFIRMED");
    onConfirm?.(appointment.id);
    toast.success(t("success.confirmed", { name: appointment.customerName }));
  };

  const markNoShow = async () => {
    if (!(await changeStatus("NO_SHOW", t("errors.noShowFailed")))) return;

    setStatus("NO_SHOW");
    toast.success(t("success.noShow", { name: appointment.customerName }));
  };

  const hasPhone = appointment.customerPhone.replace(/\D/g, "").length === 10;

  const cancel = async () => {
    if (!(await changeStatus("CANCELLED", t("errors.cancelFailed")))) return;

    toast.success(t("success.cancelled", { name: appointment.customerName }));

    if (hasPhone) {
      setStatus("CANCELLED");
      setCancelled(true);
      return;
    }

    setCancelling(false);
    onChanged?.();
  };

  const closeCancelDialog = () => {
    if (working) return;

    setCancelling(false);

    if (cancelled) {
      setCancelled(false);
      onChanged?.();
    }
  };

  const isOpen = status === "PENDING" || status === "CONFIRMED";
  const isUpcoming = new Date(appointment.date).getTime() > Date.now();
  const canReschedule = isOpen && isUpcoming;
  const contact = [appointment.customerPhone, appointment.customerEmail].filter((value) => value && value !== "N/A").join(" · ");
  const hasActions = hasPhone || canReschedule || status === "COMPLETED" || isOpen;

  // Mensaje ya escrito según el estado de la cita; el barbero lo revisa en WhatsApp antes de enviarlo
  const values = {
    name: appointment.customerName.split(" ")[0],
    business: appointment.businessName,
    service: appointment.service,
    // "jueves 12 de noviembre", sin la coma que agrega el formato
    day: new Date(appointment.date).toLocaleDateString(locale === "en" ? "en-US" : "es-MX", { weekday: "long", day: "numeric", month: "long" }).replace(",", ""),
    time: appointment.time,
  };
  const sendsConfirmation = status === "CONFIRMED" && isUpcoming;
  const message = sendsConfirmation ? tw("confirmed", values) : isOpen && isUpcoming ? tw("about", values) : tw("general", values);
  const bookAgainLink = typeof window === "undefined" ? "" : `${window.location.origin}${businessPath(appointment.businessSlug, "book")}`;

  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 gap-3 sm:gap-4">
        <p className="w-20 shrink-0 whitespace-nowrap font-semibold tabular-nums">{appointment.time}</p>

        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
            <span className="min-w-0 wrap-break-word">{appointment.customerName}</span>
            {appointment.isWalkIn && <span className="bg-amber-100 px-1.5 py-0.5 text-xs font-semibold">{t("walkIn")}</span>}
          </p>
          <p className="text-sm text-gray-600">{appointment.service}</p>
          {contact && <p className="truncate text-xs text-gray-500">{contact}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <span className={`whitespace-nowrap px-2 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>
          {t(`status.${status}`)}
        </span>

        <div className="flex items-center gap-1">
          {status === "PENDING" && (
            <button
              type="button"
              onClick={confirm}
              disabled={working}
              className="min-h-11 bg-gray-900 px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {t("confirm")}
            </button>
          )}

          {hasActions && (
            <Menu as="div" className="relative">
              <MenuButton
                aria-label={t("actions", { name: appointment.customerName })}
                className="flex h-11 w-11 items-center justify-center text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 data-open:bg-gray-100"
              >
                <MoreVertical size={20} aria-hidden="true" />
              </MenuButton>

              <MenuItems
                anchor="bottom end"
                className="z-50 mt-1 w-64 border border-gray-200 bg-white py-1 text-sm text-[#0f2733] outline-none"
              >
                {hasPhone && (
                  <MenuItem>
                    <a href={getWhatsAppUrl(appointment.customerPhone, message)} target="_blank" rel="noopener noreferrer" className={menuItemClass}>
                      <MessageCircle size={18} aria-hidden="true" />
                      {sendsConfirmation ? t("whatsappConfirmation") : t("whatsapp")}
                    </a>
                  </MenuItem>
                )}
                {canReschedule && (
                  <MenuItem>
                    <button type="button" onClick={() => setRescheduling(true)} className={menuItemClass}>
                      <CalendarClock size={18} aria-hidden="true" />
                      {t("reschedule")}
                    </button>
                  </MenuItem>
                )}
                {status === "COMPLETED" && (
                  <MenuItem>
                    <button type="button" onClick={markNoShow} className={menuItemClass}>
                      <UserX size={18} aria-hidden="true" />
                      {t("markNoShow")}
                    </button>
                  </MenuItem>
                )}
                {isOpen && (
                  <MenuItem>
                    <button type="button" onClick={() => setCancelling(true)} className={`${menuItemClass} text-[#b8431f]`}>
                      <XCircle size={18} aria-hidden="true" />
                      {t("cancelAppointment")}
                    </button>
                  </MenuItem>
                )}
              </MenuItems>
            </Menu>
          )}
        </div>
      </div>

      {rescheduling && (
        <RescheduleDialog
          appointmentId={appointment.id}
          currentDate={appointment.date}
          serviceName={appointment.service}
          onClose={() => setRescheduling(false)}
          onDone={() => {
            setRescheduling(false);
            onChanged?.();
          }}
        />
      )}

      {cancelling && (
        <BrandDialog
          title={cancelled ? t("cancelledTitle") : t("cancelAppointment")}
          subtitle={
            cancelled
              ? t("cancelledText", { name: appointment.customerName })
              : t("cancelText", { name: appointment.customerName, service: appointment.service, time: appointment.time })
          }
          closeLabel={cancelled ? t("done") : t("keep")}
          onClose={closeCancelDialog}
        >
          {cancelled ? (
            <div className="flex flex-col gap-3">
              <a
                href={getWhatsAppUrl(appointment.customerPhone, tw("cancelled", { ...values, link: bookAgainLink }))}
                target="_blank"
                rel="noopener noreferrer"
                className={`${brandPrimaryButton} gap-2`}
              >
                <MessageCircle size={18} aria-hidden="true" />
                {t("notifyCancellation")}
              </a>
              <button type="button" onClick={closeCancelDialog} className="min-h-12 font-semibold underline underline-offset-4">
                {t("done")}
              </button>
            </div>
          ) : (
            <button type="button" onClick={cancel} disabled={working} className={brandPrimaryButton}>
              {t("cancelAppointment")}
            </button>
          )}
        </BrandDialog>
      )}
    </div>
  );
}
