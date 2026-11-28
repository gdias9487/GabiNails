"use client";

import { useState } from "react";
import { MessageCircle, Pencil } from "lucide-react";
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
  formatCurrency,
  formatDateTime,
  formatTime,
} from "@/lib/formatters";
import { whatsappUrl } from "@/lib/utils";
import type { Appointment, AppData } from "@/types";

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
    toast.success(`Notificação simulada: ${type}`);
  };

  const setStatus = (status: Appointment["status"], detail: string) => {
    dataStore.updateAppointmentStatus(appointment.id, status, detail);
    toast.success("Status atualizado");
  };

  const waMsg = `Olá ${customer?.name?.split(" ")[0] ?? ""}! Sobre seu agendamento ${appointment.code} em ${formatDateTime(appointment.startAt)}.`;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {customer?.name ?? "Cliente"}
            </DialogTitle>
            <DialogDescription>
              {appointment.code} · {formatDateTime(appointment.startAt)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--color-muted-foreground)]">Status</span>
              <StatusBadge status={appointment.status} />
            </div>

            <dl className="space-y-2 rounded-xl bg-[var(--color-muted)]/50 p-4">
              <Row label="WhatsApp" value={customer?.phone ?? "—"} />
              <Row label="E-mail" value={customer?.email || "—"} />
              <Row label="Serviço" value={service?.name ?? "—"} />
              <Row
                label="Adicionais"
                value={options.length ? options.map((o) => o.name).join(", ") : "Nenhum"}
              />
              <Row
                label="Horário"
                value={`${formatTime(appointment.startAt)} – ${formatTime(appointment.endAt)}`}
              />
              <Row label="Valor total" value={formatCurrency(appointment.totalPrice)} />
              <Row label="Sinal" value={formatCurrency(appointment.depositAmount)} />
              <Row label="Observações" value={appointment.notes || "—"} />
            </dl>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--color-muted-foreground)]">
                Histórico
              </p>
              <ul className="max-h-28 space-y-1.5 overflow-y-auto text-xs text-[var(--color-muted-foreground)]">
                {appointment.history.map((h) => (
                  <li key={h.id}>
                    {formatDateTime(h.at)} — {h.action}
                    {h.detail ? `: ${h.detail}` : ""}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onEdit?.(appointment)}>
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </Button>
              {appointment.status === "pending_payment" && (
                <Button
                  size="sm"
                  onClick={() => setStatus("confirmed", "Confirmado manualmente")}
                >
                  Confirmar manualmente
                </Button>
              )}
              {appointment.status === "confirmed" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setStatus("completed", "Atendimento concluído")}
                >
                  Marcar concluído
                </Button>
              )}
              {["confirmed", "pending_payment"].includes(appointment.status) && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setStatus("no_show", "Cliente não compareceu")}
                >
                  Não compareceu
                </Button>
              )}
              {!["cancelled", "expired"].includes(appointment.status) && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setConfirmCancel(true)}
                >
                  Cancelar
                </Button>
              )}
              {customer && (
                <Button size="sm" variant="outline" asChild>
                  <a
                    href={whatsappUrl(customer.phone, waMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </Button>
              )}
            </div>

            <div className="border-t border-[var(--color-border)] pt-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--color-muted-foreground)]">
                Notificações simuladas
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  "Enviar confirmação",
                  "Enviar lembrete",
                  "Enviar aviso de alteração",
                  "Enviar aviso de cancelamento",
                ].map((label) => (
                  <Button
                    key={label}
                    size="sm"
                    variant="ghost"
                    onClick={() => notify(label)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar agendamento?</AlertDialogTitle>
            <AlertDialogDescription>
              O horário será liberado na agenda pública. Esta ação pode ser
              registrada no histórico.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#530F0E] hover:bg-[#30150E]"
              onClick={() => {
                setStatus("cancelled", "Cancelado pela profissional");
                setConfirmCancel(false);
                onOpenChange(false);
              }}
            >
              Confirmar cancelamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-[var(--color-muted-foreground)]">{label}</dt>
      <dd className="max-w-[60%] text-right font-medium">{value}</dd>
    </div>
  );
}
