"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { StatusBadge } from "@/components/status-badge";
import { dataStore } from "@/lib/repositories/data-store";
import {
  formatAppointmentAmount,
  formatCurrency,
  formatDateShort,
  formatTime,
} from "@/lib/formatters";
import { formatPhoneBR, onlyDigits, whatsappUrl } from "@/lib/utils";
import type { Appointment, AppointmentHistoryEntry, AppData } from "@/types";

interface Props {
  appointment: Appointment | null;
  data: AppData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (apt: Appointment) => void;
}

export function AppointmentDetailDialog({
  appointment,
  data,
  open,
  onOpenChange,
  onEdit,
}: Props) {
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!appointment) return null;

  const customer = data.customers.find((c) => c.id === appointment.customerId);
  const service = data.services.find((s) => s.id === appointment.serviceId);
  const options = data.options.filter((o) =>
    appointment.optionIds.includes(o.id)
  );

  const notify = (type: string) => {
    toast.success(`Aviso simulado: ${type}`);
  };

  const setStatus = (status: Appointment["status"], detail: string) => {
    void dataStore.updateAppointmentStatus(appointment.id, status, detail).then(
      () => toast.success("Status atualizado"),
      (error: unknown) =>
        toast.error(
          error instanceof Error && error.message.startsWith("Google Agenda")
            ? error.message
            : "Não consegui atualizar o status.",
        ),
    );
  };

  const firstName = customer?.name?.split(" ")[0] ?? "";
  const waMsg = `Oi, ${firstName}! Sobre o horário ${formatDateShort(appointment.startAt)} às ${formatTime(appointment.startAt)}.`;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-between gap-3 pr-6">
              <DialogTitle className="font-display text-2xl">
                {customer?.name ?? "Cliente"}
              </DialogTitle>
              <StatusBadge status={appointment.status} />
            </div>
            <DialogDescription>
              {appointment.code} · {formatDateShort(appointment.startAt)} ·{" "}
              {formatTime(appointment.startAt)}–{formatTime(appointment.endAt)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm">
            <dl className="space-y-1.5">
              {customer?.phone ? (
                <Row label="WhatsApp" value={displayPhone(customer.phone)} />
              ) : null}
              {customer?.email ? <Row label="E-mail" value={customer.email} /> : null}
              <Row label="Serviço" value={service?.name ?? "—"} />
              {options.length > 0 ? (
                <Row label="Extras" value={options.map((o) => o.name).join(", ")} />
              ) : null}
              <Row
                label="Valor"
                value={`${formatAppointmentAmount(appointment.totalPrice, service?.priceOnRequest)} · sinal ${formatCurrency(appointment.depositAmount)}`}
              />
              {appointment.notes ? <Row label="Obs." value={appointment.notes} /> : null}
            </dl>

            {appointment.history.length > 0 ? (
              <ul className="max-h-16 space-y-1 overflow-y-auto text-xs text-[var(--color-muted-foreground)]">
                {appointment.history.map((h) => (
                  <li key={h.id}>
                    {formatDateShort(h.at)} {formatTime(h.at)} · {historyLine(h)}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              {appointment.status === "pending_payment" && (
                <Button size="sm" onClick={() => setStatus("confirmed", "Confirmado")}>
                  Confirmar
                </Button>
              )}
              {appointment.status === "confirmed" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setStatus("completed", "Concluído")}
                >
                  Concluído
                </Button>
              )}
              {["confirmed", "pending_payment"].includes(appointment.status) && (
                <Button size="sm" onClick={() => setStatus("no_show", "Ausente")}>
                  Ausente
                </Button>
              )}
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setConfirmCancel(true)}
              >
                Cancelar
              </Button>
              <div className="ml-auto flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-9 px-0"
                  aria-label="Editar"
                  title="Editar"
                  onClick={() => onEdit?.(appointment)}
                >
                  <Pencil />
                </Button>
                {customer && (
                  <Button size="sm" variant="outline" className="w-9 px-0" asChild>
                    <a
                      href={whatsappUrl(customer.phone, waMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="WhatsApp"
                      title="WhatsApp"
                    >
                      <WhatsAppIcon />
                    </a>
                  </Button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-1 border-t border-[var(--color-border)] pt-2">
              <span className="mr-1 text-xs text-[var(--color-muted-foreground)]">Avisos</span>
              {(
                [
                  ["Confirmação", "confirmação"],
                  ["Lembrete", "lembrete"],
                  ["Alteração", "alteração"],
                  ["Cancelamento", "cancelamento"],
                ] as const
              ).map(([label, type]) => (
                <Button key={type} size="sm" variant="ghost" onClick={() => notify(type)}>
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar este horário?</AlertDialogTitle>
            <AlertDialogDescription>
              Sai do calendário e do Google.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]"
              onClick={() => {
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

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.52 3.48A11.8 11.8 0 0 0 12.06 0C5.5 0 .16 5.33.16 11.89c0 2.1.55 4.14 1.59 5.95L0 24l6.34-1.66a11.9 11.9 0 0 0 5.72 1.46h.01c6.55 0 11.89-5.33 11.89-11.89 0-3.18-1.24-6.16-3.44-8.43ZM12.07 21.82h-.01a9.9 9.9 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.65-.24-.38a9.86 9.86 0 0 1-1.51-5.27c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.89-9.88 9.89Zm5.42-7.4c-.3-.15-1.76-.87-2.03-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.34Z" />
    </svg>
  );
}

function displayPhone(phone: string) {
  const digits = onlyDigits(phone);
  const local = digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
  return formatPhoneBR(local) || phone;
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
