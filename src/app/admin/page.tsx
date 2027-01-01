"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CalendarDays, CalendarPlus, Clock3, DollarSign, Hourglass, Ban } from "lucide-react";
import { toast } from "sonner";
import { AppointmentFormDialog } from "@/components/admin/appointment-form-dialog";
import { AppointmentStatusPill } from "@/components/admin/appointment-table";
import { MonthCalendar } from "@/components/admin/month-calendar";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import {
  appointmentsOnDay,
  blocksOnDay,
  expectedRevenue,
  inDateRange,
  periodBounds,
  receivedDeposit,
  upcomingBlockNotices,
  type DashboardPeriod,
} from "@/lib/agenda-model";
import { appointmentServiceNames, formatAppointmentAmount, formatCurrency } from "@/lib/formatters";
import { clockFromMinutes, monthGrid, recifeClock, recifeDateKey, recifeLongDate, startOfMonthKey } from "@/lib/studio-time";
import { cn } from "@/lib/utils";

let cachedNow = 0;

function subscribeNow(onStoreChange: () => void) {
  cachedNow = Date.now();
  const timer = window.setInterval(() => {
    cachedNow = Date.now();
    onStoreChange();
  }, 30000);
  return () => window.clearInterval(timer);
}

function getNow() {
  if (cachedNow === 0) cachedNow = Date.now();
  return cachedNow;
}

function getServerNow() {
  return 0;
}

const PERIODS: { id: DashboardPeriod; label: string }[] = [
  { id: "hoje", label: "Hoje" },
  { id: "semana", label: "Esta semana" },
  { id: "mes", label: "Este mês" },
];

export default function AdminPage() {
  const data = useAppData();
  const todayKey = recifeDateKey();
  const [period, setPeriod] = useState<DashboardPeriod>("hoje");
  const [monthKey, setMonthKey] = useState(startOfMonthKey(todayKey));
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [formOpen, setFormOpen] = useState(false);

  const bounds = periodBounds(period, todayKey);
  const periodAppointments = useMemo(
    () => data.appointments.filter((appointment) => inDateRange(appointment.startAt, bounds.start, bounds.end)),
    [bounds.end, bounds.start, data.appointments],
  );

  const stats = {
    total: periodAppointments.length,
    confirmed: periodAppointments.filter((appointment) => appointment.status === "confirmed" || appointment.status === "completed").length,
    pending: periodAppointments.filter((appointment) => appointment.status === "pending_payment").length,
    expected: periodAppointments.reduce((sum, appointment) => sum + expectedRevenue(appointment), 0),
    received: periodAppointments.reduce((sum, appointment) => sum + receivedDeposit(appointment), 0),
  };

  const dayAppointments = appointmentsOnDay(data.appointments, selectedDay);
  const now = useSyncExternalStore(subscribeNow, getNow, getServerNow);
  const nextToday = dayAppointments.find(
    (appointment) =>
      new Date(appointment.startAt).getTime() >= now &&
      ["pending_payment", "confirmed"].includes(appointment.status),
  );

  const appointmentDays = useMemo(() => {
    const days = new Set<string>();
    for (const appointment of data.appointments) {
      if (appointment.status === "cancelled") continue;
      days.add(recifeDateKey(appointment.startAt));
    }
    return days;
  }, [data.appointments]);

  const blockedDays = useMemo(() => {
    const days = new Set<string>();
    for (const key of monthGrid(monthKey)) {
      if (blocksOnDay(data, key).some((block) => block.kind === "block")) days.add(key);
    }
    return days;
  }, [data, monthKey]);

  const upcoming = data.appointments
    .filter(
      (appointment) =>
        new Date(appointment.startAt).getTime() >= now &&
        ["pending_payment", "confirmed"].includes(appointment.status),
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    .slice(0, 3);

  const activeBlocks = blocksOnDay(data, selectedDay).filter((block) => block.kind === "block");
  const blockNotices = upcomingBlockNotices(data, todayKey);
  const nextAppointment = data.appointments
    .filter(
      (appointment) =>
        new Date(appointment.endAt).getTime() >= now &&
        ["pending_payment", "confirmed"].includes(appointment.status),
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0];

  const cards = [
    { label: "Agendamentos", value: String(stats.total), icon: CalendarDays, tone: "bg-[#f8e5d7] text-[#530f0e]" },
    { label: "Confirmados", value: String(stats.confirmed), icon: Clock3, tone: "bg-[#AFC8A4] text-[#3A2321]" },
    { label: "Aguardando pagamento", value: String(stats.pending), icon: Hourglass, tone: "bg-[#E7C27A] text-[#3A2321]" },
    { label: "Receita prevista", value: formatCurrency(stats.expected), icon: DollarSign, tone: "bg-[#f3a0aa]/40 text-[#530f0e]" },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium">Resumo</h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Olá, {data.settings.professionalName || "Gabi"}. {recifeLongDate(todayKey)}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[var(--color-border)] bg-[var(--color-inset)] p-1">
            {PERIODS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                aria-pressed={period === item.id}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm",
                  period === item.id ? "bg-[var(--color-primary)] text-[var(--color-primary-foreground)]" : "text-[var(--color-foreground)]",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <Button onClick={() => setFormOpen(true)}>
            <CalendarPlus className="h-4 w-4" />
            Novo agendamento
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="catalog-panel flex items-center gap-3">
            <span className={cn("grid h-10 w-10 place-items-center rounded-full", card.tone)}>
              <card.icon className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-xs text-[var(--color-muted-foreground)]">{card.label}</p>
              <p className="text-2xl font-semibold text-[var(--color-foreground)]">{card.value}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="text-xs text-[var(--color-muted-foreground)]">
        Receita prevista soma o valor dos agendamentos do período. Sinais recebidos no mesmo período: {formatCurrency(stats.received)}.
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <section className="catalog-panel" aria-labelledby="today-agenda-title">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="today-agenda-title" className="text-base font-medium text-[var(--color-primary)]">
              {selectedDay === todayKey ? "Agenda de hoje" : recifeLongDate(selectedDay)}
            </h2>
            <Link href="/admin/agenda" className="text-sm font-medium text-[var(--color-primary)]">
              Ver agenda completa
            </Link>
          </div>

          {activeBlocks.length > 0 ? (
            <div className="mb-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3 text-sm">
              <p className="font-medium">{selectedDay === todayKey ? "Bloqueio ativo" : "Bloqueio neste dia"}</p>
              {activeBlocks.map((block) => (
                <p key={block.key} className="text-[var(--color-muted-foreground)]">
                  {block.reason} · {block.allDay ? "Dia inteiro" : `${clockFromMinutes(block.start)}–${clockFromMinutes(block.end)}`}
                </p>
              ))}
              <p className="mt-1 text-[var(--color-muted-foreground)]">
                {nextAppointment
                  ? `Próximo atendimento: ${recifeLongDate(recifeDateKey(nextAppointment.startAt))} às ${recifeClock(nextAppointment.startAt)}.`
                  : "Não há próximo atendimento nos dados da agenda."}
              </p>
            </div>
          ) : null}

          {dayAppointments.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] px-4 py-5 text-sm text-[var(--color-muted-foreground)]">
              <CalendarDays className="h-5 w-5" aria-hidden />
              {selectedDay === todayKey ? "Nenhum atendimento hoje." : "Nenhum atendimento neste dia."}
            </div>
          ) : (
            <ol className="customer-timeline">
              {dayAppointments.map((appointment) => {
                const customer = data.customers.find((item) => item.id === appointment.customerId);
                const service = data.services.find((item) => item.id === appointment.serviceId);
                const highlight = nextToday?.id === appointment.id;
                return (
                  <li key={appointment.id} className={cn("customer-timeline-item", highlight && "rounded-xl bg-[#f3a0aa33] px-3 py-2")}>
                    <span className="customer-timeline-dot" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-[var(--color-muted-foreground)]">
                        {recifeClock(appointment.startAt)} – {recifeClock(appointment.endAt)}
                      </p>
                      <p className="font-medium">{customer?.name ?? "Cliente"}</p>
                      <p className="text-sm text-[var(--color-muted-foreground)]">
                        {appointmentServiceNames(appointment.notes, service?.name).join(", ") || "Serviço"}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[var(--color-primary)]">
                          {formatAppointmentAmount(appointment.totalPrice, service?.priceOnRequest)}
                        </span>
                        <AppointmentStatusPill status={appointment.status} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="space-y-6">
          <section className="catalog-panel" aria-labelledby="mini-calendar-title">
            <h2 id="mini-calendar-title" className="mb-3 text-base font-medium text-[var(--color-primary)]">
              Calendário
            </h2>
            <MonthCalendar
              monthKey={monthKey}
              todayKey={todayKey}
              selectedKey={selectedDay}
              appointmentDays={appointmentDays}
              blockedDays={blockedDays}
              onMonthChange={setMonthKey}
              onSelect={setSelectedDay}
            />
          </section>

          <section className="catalog-panel" aria-labelledby="next-appointments-title">
            <h2 id="next-appointments-title" className="mb-3 text-base font-medium text-[var(--color-primary)]">
              Próximos agendamentos
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-[var(--color-muted-foreground)]">Nenhum agendamento futuro.</p>
            ) : (
              <ul className="space-y-3">
                {upcoming.map((appointment) => {
                  const customer = data.customers.find((item) => item.id === appointment.customerId);
                  const service = data.services.find((item) => item.id === appointment.serviceId);
                  return (
                    <li key={appointment.id} className="text-sm">
                      <p className="font-medium">{customer?.name ?? "Cliente"}</p>
                      <p className="text-[var(--color-muted-foreground)]">
                        {recifeDateKey(appointment.startAt).split("-").reverse().join("/")} · {recifeClock(appointment.startAt)} ·{" "}
                        {service?.name ?? "Serviço"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="catalog-panel" aria-labelledby="block-alerts-title">
            <h2 id="block-alerts-title" className="mb-3 text-base font-medium text-[var(--color-primary)]">
              Bloqueios
            </h2>
            {blockNotices.length === 0 ? (
              <p className="text-sm text-[var(--color-muted-foreground)]">Nenhum bloqueio ativo ou próximo.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {blockNotices.map((block) => (
                  <li key={block.key} className="flex items-start gap-2">
                    <Ban className="mt-0.5 h-4 w-4 text-[var(--color-muted-foreground)]" aria-hidden />
                    <span>
                      {block.reason}
                      <span className="block text-[var(--color-muted-foreground)]">
                        {block.active ? "Ativo hoje · " : "Próximo · "}
                        {block.when}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <AppointmentFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        appointment={null}
        data={data}
        preset={{ date: todayKey }}
        onSaved={() => toast.success("Agendamento criado")}
      />
    </div>
  );
}
