"use client";

import { useState } from "react";
import { MessageCircle, Pencil } from "lucide-react";
import { toast } from "sonner";
import { AppointmentStatusPill } from "@/components/admin/appointment-table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { dataStore } from "@/lib/repositories/data-store";
import {
  appointmentServiceNames,
  formatAppointmentAmount,
  formatCurrency,
  formatDateShort,
  formatDuration,
  formatTime,
} from "@/lib/formatters";
import { recifeClock, recifeDateKey } from "@/lib/studio-time";
import { formatCustomerPhone, whatsappUrl } from "@/lib/utils";
import type { Appointment, AppointmentHistoryEntry, AppData } from "@/types";

interface Props {
  appointment: Appointment | null;
  data: AppData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (apt: Appointment) => void;
  onConfirm?: (apt: Appointment) => void;
}

function paymentLabel(appointment: Appointment) {
  if (appointment.status === "pending_payment") return "Sinal pendente";
  if (appointment.status === "confirmed" || appointment.status === "completed") return "Sinal recebido";
  if (appointment.status === "expired") return "Pagamento expirado";
  if (appointment.status === "cancelled") return "Agendamento cancelado";
  if (appointment.status === "no_show") return "Cliente ausente";
  return "Pagamento conforme o status";
}

export function AppointmentDetailDialog({
  appointment,
  data,
  open,
  onOpenChange,
  onEdit,
  onConfirm,
}: Props) {
  const [confirmCancel, setConfirmCancel] = useState(false);

  const customer = appointment ? data.customers.find((item) => item.id === appointment.customerId) : undefined;
  const service = appointment ? data.services.find((item) => item.id === appointment.serviceId) : undefined;
  const options = appointment ? data.options.filter((item) => appointment.optionIds.includes(item.id)) : [];
  const duration = appointment
    ? Math.max(0, Math.round((new Date(appointment.endAt).getTime() - new Date(appointment.startAt).getTime()) / 60000))
    : 0;
  const remaining =
    appointment && appointment.totalPrice > 0 ? Math.max(0, appointment.totalPrice - appointment.depositAmount) : null;
  const firstName = customer?.name?.split(" ")[0] ?? "";
  const waMsg = appointment
    ? `Oi, ${firstName}! Sobre o horário ${recifeDateKey(appointment.startAt).split("-").reverse().join("/")} às ${recifeClock(appointment.startAt)}.`
    : "";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="client-drawer"
          overlayClassName="bg-black/25 backdrop-blur-[1px]"
          style={{
            left: "auto",
            right: 0,
            top: 0,
            bottom: 0,
            transform: "none",
            translate: "none",
            width: "min(100vw, 520px)",
            maxWidth: "none",
            height: "100dvh",
            maxHeight: "none",
            borderRadius: 0,
          }}
        >
          {appointment ? (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="font-display text-2xl text-[var(--color-primary)]">
                  {customer?.name ?? "Cliente"}
                </DialogTitle>
                <DialogDescription>
                  {appointment.code} · {recifeDateKey(appointment.startAt).split("-").reverse().join("/")} ·{" "}
                  {recifeClock(appointment.startAt)}–{recifeClock(appointment.endAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap items-center gap-2">
                <AppointmentStatusPill status={appointment.status} />
                <span className="text-sm text-[var(--color-muted-foreground)]">{paymentLabel(appointment)}</span>
              </div>

              <dl className="space-y-2 text-sm">
                {customer?.phone ? <Row label="WhatsApp" value={formatCustomerPhone(customer.phone)} /> : null}
                {customer?.email ? <Row label="E-mail" value={customer.email} /> : null}
                <Row
                  label="Serviço"
                  value={appointmentServiceNames(appointment.notes, service?.name).join(", ") || "—"}
                />
                <Row label="Adicionais" value={options.length > 0 ? options.map((item) => item.name).join(", ") : "Nenhum"} />
                <Row label="Duração" value={formatDuration(duration)} />
                <Row label="Valor total" value={formatAppointmentAmount(appointment.totalPrice, service?.priceOnRequest)} />
                <Row label="Sinal" value={formatCurrency(appointment.depositAmount)} />
                {remaining !== null ? <Row label="Saldo restante" value={formatCurrency(remaining)} /> : null}
                {appointment.notes ? <Row label="Obs." value={appointment.notes} /> : null}
              </dl>

              {customer?.phone ? (
                <Button asChild variant="outline" className="w-full">
                  <a href={whatsappUrl(customer.phone, waMsg)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4" />
                    Abrir WhatsApp
                  </a>
                </Button>
              ) : null}

              {appointment.history.length > 0 ? (
                <ul className="max-h-28 space-y-1 overflow-y-auto text-xs text-[var(--color-muted-foreground)]">
                  {appointment.history.map((entry) => (
                    <li key={entry.id}>
                      {formatDateShort(entry.at)} {formatTime(entry.at)} · {historyLine(entry)}
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                {appointment.status === "pending_payment" && onConfirm ? (
                  <Button size="sm" onClick={() => onConfirm(appointment)}>
                    Confirmar
                  </Button>
                ) : null}
                <Button size="sm" variant="destructive" onClick={() => setConfirmCancel(true)}>
                  Cancelar
                </Button>
                <Button size="sm" variant="outline" onClick={() => onEdit?.(appointment)}>
                  <Pencil className="h-4 w-4" />
                  Editar
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar este horário?</AlertDialogTitle>
            <AlertDialogDescription>Sai do calendário e do Google.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]"
              onClick={() => {
                if (!appointment) return;
                const id = appointment.id;
                void dataStore.deleteAppointment(id).then(
                  () => {
                    setConfirmCancel(false);
                    onOpenChange(false);
                    toast.success("Cancelado");
                  },
                  (error: unknown) =>
                    toast.error(
                      error instanceof Error && error.message.startsWith("Google Agenda")
                        ? error.message
                        : "Não consegui cancelar o agendamento.",
                    ),
                );
              }}
            >
              Cancelar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function historyLine(entry: AppointmentHistoryEntry) {
  if (entry.action.startsWith("Status:")) return entry.detail || entry.action;
  return entry.action;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-[var(--color-muted-foreground)]">{label}</dt>
      <dd className="max-w-[60%] text-right font-medium">{value}</dd>
    </div>
  );
}
