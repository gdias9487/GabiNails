"use client";

import { Mail, MessageCircle, Phone } from "lucide-react";
import { AppointmentStatusPill } from "@/components/admin/appointment-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  appointmentDurationMinutes,
  customerInitials,
  type CustomerRecord,
} from "@/lib/customer-record";
import {
  appointmentServiceNames,
  formatAppointmentAmount,
  formatCurrency,
  formatDateShort,
  formatDuration,
  formatTime,
} from "@/lib/formatters";
import { formatCustomerPhone, whatsappUrl } from "@/lib/utils";
import type { AppData, Appointment } from "@/types";

function serviceLabel(data: AppData, appointment: Appointment) {
  const service = data.services.find((item) => item.id === appointment.serviceId);
  return appointmentServiceNames(appointment.notes, service?.name).join(", ") || "Serviço";
}

function amountLabel(data: AppData, appointment: Appointment) {
  const service = data.services.find((item) => item.id === appointment.serviceId);
  return formatAppointmentAmount(appointment.totalPrice, service?.priceOnRequest);
}

function TimelineItem({ data, appointment }: { data: AppData; appointment: Appointment }) {
  return (
    <li className="customer-timeline-item">
      <span className="customer-timeline-dot" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="font-medium text-[var(--color-foreground)]">{serviceLabel(data, appointment)}</p>
          <AppointmentStatusPill status={appointment.status} />
        </div>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          {formatDateShort(appointment.startAt)} · {formatTime(appointment.startAt)} · {formatDuration(appointmentDurationMinutes(appointment))}
        </p>
        <p className="mt-1 text-sm font-medium text-[var(--color-primary)]">{amountLabel(data, appointment)}</p>
      </div>
    </li>
  );
}

export function CustomerDrawer({
  record,
  data,
  open,
  onOpenChange,
}: {
  record: CustomerRecord | null;
  data: AppData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const customer = record?.customer;
  const nextService = record?.next ? data.services.find((item) => item.id === record.next?.serviceId) : undefined;

  return (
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
        {customer && record ? (
          <>
            <DialogHeader className="pr-8">
              <div className="flex items-start gap-3">
                <span className="customer-avatar customer-avatar-lg" aria-hidden>
                  {customerInitials(customer.name)}
                </span>
                <div className="min-w-0">
                  <DialogTitle className="font-display text-2xl text-[var(--color-primary)]">{customer.name}</DialogTitle>
                  <DialogDescription className="sr-only">Ficha da cliente</DialogDescription>
                  <div className="mt-2 space-y-1 text-sm text-[var(--color-muted-foreground)]">
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4" aria-hidden />
                      {formatCustomerPhone(customer.phone)}
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail className="h-4 w-4" aria-hidden />
                      {customer.email || "Sem e-mail"}
                    </p>
                  </div>
                </div>
              </div>
            </DialogHeader>

            <Button asChild variant="outline" className="w-full">
              <a href={whatsappUrl(customer.phone)} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4" />
                Abrir WhatsApp
              </a>
            </Button>

            <section aria-labelledby="customer-summary-title">
              <h3 id="customer-summary-title" className="font-display text-lg text-[var(--color-primary)]">
                Resumo
              </h3>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="customer-stat">
                  <p>{record.completedCount}</p>
                  <span>Concluídos</span>
                </div>
                <div className="customer-stat">
                  <p>{record.cancelledCount}</p>
                  <span>Cancelamentos</span>
                </div>
                <div className="customer-stat">
                  <p>{formatCurrency(record.received)}</p>
                  <span>Sinais recebidos</span>
                </div>
              </div>
              <p className="mt-2 text-xs text-[var(--color-muted-foreground)]">
                Confirmados: {record.confirmedCount}. O valor estimado dos serviços confirmados ou concluídos é {formatCurrency(record.estimated)} e não entra como recebido.
              </p>
            </section>

            <section aria-labelledby="customer-next-title">
              <h3 id="customer-next-title" className="font-display text-lg text-[var(--color-primary)]">
                Próximo agendamento
              </h3>
              {record.next ? (
                <div className="customer-next-card mt-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium">{serviceLabel(data, record.next)}</p>
                    <AppointmentStatusPill status={record.next.status} />
                  </div>
                  <p className="mt-2 text-sm">
                    {formatDateShort(record.next.startAt)} · {formatTime(record.next.startAt)}
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                    {formatDuration(appointmentDurationMinutes(record.next))} · {amountLabel(data, record.next)}
                    {nextService?.priceOnRequest ? "" : ` · sinal ${formatCurrency(record.next.depositAmount)}`}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-[var(--color-muted-foreground)]">Não há reserva futura para esta cliente.</p>
              )}
            </section>

            <section aria-labelledby="customer-history-title">
              <h3 id="customer-history-title" className="font-display text-lg text-[var(--color-primary)]">
                Histórico
              </h3>
              {record.history.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--color-muted-foreground)]">Nenhum agendamento registrado.</p>
              ) : (
                <div className="mt-3 space-y-5">
                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-[var(--color-muted-foreground)]">
                      Reservas futuras
                    </p>
                    {record.upcoming.length ? (
                      <ol className="customer-timeline">
                        {record.upcoming.map((appointment) => (
                          <TimelineItem key={appointment.id} data={data} appointment={appointment} />
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-[var(--color-muted-foreground)]">Nenhuma reserva futura.</p>
                    )}
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-[var(--color-muted-foreground)]">
                      Atendimentos anteriores
                    </p>
                    {record.past.length ? (
                      <ol className="customer-timeline">
                        {record.past.map((appointment) => (
                          <TimelineItem key={appointment.id} data={data} appointment={appointment} />
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-[var(--color-muted-foreground)]">Nenhum atendimento anterior.</p>
                    )}
                  </div>
                </div>
              )}
            </section>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
