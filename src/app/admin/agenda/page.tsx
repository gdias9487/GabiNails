"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  format,
  isSameDay,
  parseISO,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppointmentDetailDialog } from "@/components/admin/appointment-detail-dialog";
import { AppointmentFormDialog } from "@/components/admin/appointment-form-dialog";
import { StatusBadge } from "@/components/status-badge";
import { BRAND } from "@/lib/brand";
import { formatCurrency, formatTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Appointment } from "@/types";
import { EmptyState } from "@/components/ui-states";

export default function AgendaPage() {
  const data = useAppData();
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const [weekStart, setWeekStart] = useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);

  const dayAppointments = useMemo(
    () =>
      data.appointments
        .filter((a) => isSameDay(parseISO(a.startAt), selectedDay))
        .sort(
          (a, b) => parseISO(a.startAt).getTime() - parseISO(b.startAt).getTime()
        ),
    [data.appointments, selectedDay]
  );

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const listAppointments = useMemo(
    () =>
      [...data.appointments].sort(
        (a, b) => parseISO(a.startAt).getTime() - parseISO(b.startAt).getTime()
      ),
    [data.appointments]
  );

  const openDetail = (apt: Appointment) => {
    setSelected(apt);
    setDetailOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (apt: Appointment) => {
    setDetailOpen(false);
    setEditing(apt);
    setFormOpen(true);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-medium sm:text-3xl">Agenda</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Visualize e gerencie os atendimentos
          </p>
        </div>
        <Button onClick={openCreate} className="w-full shrink-0 sm:w-auto">
          <Plus className="h-4 w-4" />
          Novo agendamento
        </Button>
      </div>

      <Tabs defaultValue="semana">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
          <TabsTrigger value="dia" className="flex-1 sm:flex-none">Dia</TabsTrigger>
          <TabsTrigger value="semana" className="flex-1 sm:flex-none">Semana</TabsTrigger>
          <TabsTrigger value="lista" className="flex-1 sm:flex-none">Lista</TabsTrigger>
        </TabsList>

        <TabsContent value="dia" className="space-y-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedDay((d) => addDays(d, -1))}
            >
              Anterior
            </Button>
            <p className="flex-1 text-center font-medium capitalize">
              {format(selectedDay, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedDay((d) => addDays(d, 1))}
            >
              Próximo
            </Button>
          </div>
          {dayAppointments.length === 0 ? (
            <EmptyState
              title="Nenhum atendimento neste dia"
              description="Crie um agendamento ou selecione outro dia."
            />
          ) : (
            <ul className="space-y-2">
              {dayAppointments.map((apt) => (
                <AppointmentRow
                  key={apt.id}
                  apt={apt}
                  data={data}
                  onClick={() => openDetail(apt)}
                />
              ))}
            </ul>
          )}
          {/* Blocks of the day */}
          {data.blockedPeriods
            .filter((b) => isSameDay(parseISO(b.startAt), selectedDay))
            .map((b) => (
              <div
                key={b.id}
                className={cn(
                  "rounded-xl border px-4 py-3 text-sm",
                  BRAND.statusColors.blocked.bg,
                  BRAND.statusColors.blocked.border,
                  BRAND.statusColors.blocked.text
                )}
              >
                Bloqueio · {formatTime(b.startAt)} – {formatTime(b.endAt)} · {b.reason}
              </div>
            ))}
        </TabsContent>

        <TabsContent value="semana">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => setWeekStart((d) => addDays(d, -7))}
            >
              Anterior
            </Button>
            <p className="min-w-0 flex-1 text-center text-xs font-medium sm:text-sm">
              {format(weekStart, "d MMM", { locale: ptBR })} –{" "}
              {format(addDays(weekStart, 6), "d MMM yyyy", { locale: ptBR })}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => setWeekStart((d) => addDays(d, 7))}
            >
              Próxima
            </Button>
          </div>
          <div className="no-scrollbar -mx-1 overflow-x-auto px-1">
            <div className="grid min-w-[640px] grid-cols-7 gap-2 md:min-w-0">
            {weekDays.map((day) => {
              const apts = data.appointments
                .filter((a) => isSameDay(parseISO(a.startAt), day))
                .sort(
                  (a, b) =>
                    parseISO(a.startAt).getTime() - parseISO(b.startAt).getTime()
                );
              const blocks = data.blockedPeriods.filter((b) =>
                isSameDay(parseISO(b.startAt), day)
              );
              return (
                <div
                  key={day.toISOString()}
                  className="min-h-[180px] rounded-xl border border-[var(--color-border)] bg-[#F8E5D7] p-2"
                >
                  <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted-foreground)]">
                    {format(day, "EEE d", { locale: ptBR })}
                  </p>
                  <div className="space-y-1.5">
                    {apts.map((apt) => {
                      const customer = data.customers.find(
                        (c) => c.id === apt.customerId
                      );
                      const style = BRAND.statusColors[apt.status];
                      return (
                        <button
                          key={apt.id}
                          type="button"
                          onClick={() => openDetail(apt)}
                          className={cn(
                            "w-full rounded-lg border px-2 py-1.5 text-left text-[11px] leading-snug transition hover:opacity-90",
                            style.bg,
                            style.border,
                            style.text
                          )}
                        >
                          <span className="font-semibold">{formatTime(apt.startAt)}</span>
                          <br />
                          {customer?.name.split(" ")[0]}
                        </button>
                      );
                    })}
                    {blocks.map((b) => (
                      <div
                        key={b.id}
                        className={cn(
                          "rounded-lg border px-2 py-1.5 text-[11px]",
                          BRAND.statusColors.blocked.bg,
                          BRAND.statusColors.blocked.border,
                          BRAND.statusColors.blocked.text
                        )}
                      >
                        {formatTime(b.startAt)} · {b.reason}
                      </div>
                    ))}
                    {!apts.length && !blocks.length && (
                      <p className="px-1 text-[11px] text-[var(--color-muted-foreground)]">
                        Livre
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="lista">
          {listAppointments.length === 0 ? (
            <EmptyState title="Nenhum agendamento" />
          ) : (
            <ul className="space-y-2">
              {listAppointments.map((apt) => (
                <AppointmentRow
                  key={apt.id}
                  apt={apt}
                  data={data}
                  onClick={() => openDetail(apt)}
                  showDate
                />
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <AppointmentDetailDialog
        appointment={
          selected
            ? data.appointments.find((a) => a.id === selected.id) ?? selected
            : null
        }
        data={data}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={openEdit}
      />

      <AppointmentFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        appointment={editing}
        data={data}
        onSaved={() => toast.success(editing ? "Agendamento atualizado" : "Agendamento criado")}
      />
    </div>
  );
}

function AppointmentRow({
  apt,
  data,
  onClick,
  showDate,
}: {
  apt: Appointment;
  data: ReturnType<typeof useAppData>;
  onClick: () => void;
  showDate?: boolean;
}) {
  const customer = data.customers.find((c) => c.id === apt.customerId);
  const service = data.services.find((s) => s.id === apt.serviceId);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[#F8E5D7] px-4 py-3 text-left shadow-sm transition hover:border-[var(--color-accent)]"
    >
      <div>
        <p className="font-medium">
          {showDate && (
            <span className="text-[var(--color-muted-foreground)]">
              {format(parseISO(apt.startAt), "dd/MM")} ·{" "}
            </span>
          )}
          {formatTime(apt.startAt)} – {formatTime(apt.endAt)} · {customer?.name}
        </p>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          {service?.name} · {formatCurrency(apt.totalPrice)}
        </p>
      </div>
      <StatusBadge status={apt.status} />
    </button>
  );
}
