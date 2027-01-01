"use client";

import { Fragment, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  Coffee,
  Lock,
  Plus,
  Search,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { AppointmentDetailDialog } from "@/components/admin/appointment-detail-dialog";
import { AppointmentFormDialog } from "@/components/admin/appointment-form-dialog";
import { AppointmentStatusPill } from "@/components/admin/appointment-table";
import { weekdayShort } from "@/components/admin/month-calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAppData } from "@/hooks/use-app-data";
import {
  appointmentsOnDay,
  blocksOnDay,
  dayBounds,
  dayRanges,
  minuteInRanges,
  periodBounds,
  type AgendaView,
} from "@/lib/agenda-model";
import { OCCUPYING_STATUSES } from "@/lib/availability";
import { lunchAppliesOn } from "@/lib/schedule-ranges";
import { appointmentServiceNames, formatAppointmentAmount, statusLabel } from "@/lib/formatters";
import { recurrenceSummary } from "@/lib/recurrence";
import { dataStore } from "@/lib/repositories/data-store";
import {
  addDateKey,
  clockFromMinutes,
  parseClock,
  recifeClock,
  recifeDateKey,
  recifeLongDate,
  recifeMinutes,
  startOfWeekKey,
} from "@/lib/studio-time";
import { cn, whatsappUrl } from "@/lib/utils";
import type { Appointment, AppointmentStatus, AppData, BlockedPeriod } from "@/types";

type Bucket = "confirmed" | "pending" | "cancelled" | "no_show";
type ListPeriod = "proximos" | "hoje" | "semana" | "mes" | "todos" | "personalizado";

const PX = 1.2;
const STATUS_ICON: Record<AppointmentStatus, LucideIcon> = {
  confirmed: CircleCheck,
  completed: CircleCheck,
  pending_payment: Clock,
  expired: Clock,
  cancelled: CircleX,
  no_show: CircleMinus,
};
const VIEW_LABEL: Record<AgendaView, string> = { lista: "Lista", dia: "Dia", semana: "Semana" };
const PERIOD_LABEL: Record<ListPeriod, string> = {
  proximos: "Próximos",
  hoje: "Hoje",
  semana: "Esta semana",
  mes: "Este mês",
  todos: "Todos",
  personalizado: "Personalizado",
};

function subscribeMobile(onStoreChange: () => void) {
  const media = window.matchMedia("(max-width: 767px)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function getMobile() {
  return window.matchMedia("(max-width: 767px)").matches;
}

function getServerMobile() {
  return false;
}

function bucket(status: AppointmentStatus): Bucket {
  if (status === "confirmed" || status === "completed") return "confirmed";
  if (status === "cancelled") return "cancelled";
  if (status === "no_show") return "no_show";
  return "pending";
}

function formatDateBR(dateKey: string) {
  const [year, month, day] = dateKey.split("-");
  return `${day}/${month}/${year}`;
}

function matchesQuery(appointment: Appointment, data: AppData, term: string) {
  if (!term) return true;
  const customer = data.customers.find((item) => item.id === appointment.customerId);
  const service = data.services.find((item) => item.id === appointment.serviceId);
  const names = appointmentServiceNames(appointment.notes, service?.name).join(" ");
  return `${customer?.name ?? ""} ${names}`.toLocaleLowerCase("pt-BR").includes(term);
}

function inclusiveEndKey(block: BlockedPeriod) {
  const endKey = recifeDateKey(block.endAt);
  if (block.allDay && recifeClock(block.endAt) === "00:00") return addDateKey(endKey, -1);
  return endKey;
}

function isLunchBlock(block: BlockedPeriod) {
  return Boolean(block.recurrence) && /almo[cç]o/i.test(block.reason);
}

type BlockGroup = {
  key: string;
  reason: string;
  startKey: string;
  endKey: string;
  allDay: boolean;
  recurring: boolean;
  openEnded: boolean;
  label: string;
};

function manualBlockGroups(blocks: BlockedPeriod[], todayKey: string): BlockGroup[] {
  const rows = blocks
    .filter((block) => !isLunchBlock(block))
    .map((block) => {
      const startKey = recifeDateKey(block.startAt);
      const endKey = block.recurrence?.until || inclusiveEndKey(block);
      return { block, startKey, endKey };
    })
    .filter((row) => row.endKey >= todayKey || Boolean(row.block.recurrence && !row.block.recurrence.until))
    .sort((a, b) => a.startKey.localeCompare(b.startKey) || a.endKey.localeCompare(b.endKey));

  const groups: BlockGroup[] = [];
  for (const row of rows) {
    const previous = groups[groups.length - 1];
    const canMerge =
      previous &&
      !row.block.recurrence &&
      !previous.recurring &&
      row.block.allDay &&
      previous.allDay &&
      previous.reason === row.block.reason &&
      previous.endKey >= addDateKey(row.startKey, -1);
    if (canMerge && previous) {
      previous.endKey = row.endKey > previous.endKey ? row.endKey : previous.endKey;
      previous.label =
        previous.startKey === previous.endKey
          ? `${formatDateBR(previous.startKey)} · Dia inteiro`
          : `${formatDateBR(previous.startKey)} a ${formatDateBR(previous.endKey)}`;
      continue;
    }
    groups.push({
      key: row.block.id,
      reason: row.block.reason,
      startKey: row.startKey,
      endKey: row.endKey,
      allDay: Boolean(row.block.allDay),
      recurring: Boolean(row.block.recurrence),
      openEnded: Boolean(row.block.recurrence && !row.block.recurrence.until),
      label: blockGroupLabel(row.block, row.startKey, row.endKey),
    });
  }
  return groups;
}

function blockGroupLabel(block: BlockedPeriod, startKey: string, endKey: string) {
  const summary = recurrenceSummary(block);
  if (block.recurrence) {
    const hours = block.allDay ? "Dia inteiro" : `${recifeClock(block.startAt)}–${recifeClock(block.endAt)}`;
    return summary ? `${hours} · ${summary}` : hours;
  }
  if (block.allDay) {
    return startKey === endKey ? `${formatDateBR(startKey)} · Dia inteiro` : `${formatDateBR(startKey)} a ${formatDateBR(endKey)}`;
  }
  if (startKey === endKey) return `${formatDateBR(startKey)} · ${recifeClock(block.startAt)}–${recifeClock(block.endAt)}`;
  return `${formatDateBR(startKey)} ${recifeClock(block.startAt)} a ${formatDateBR(endKey)} ${recifeClock(block.endAt)}`;
}

function calendarBlocks(data: AppData, dateKey: string) {
  const items = blocksOnDay(data, dateKey).filter((item) => {
    if (item.kind !== "block" || !item.allDay) return true;
    const source = data.blockedPeriods.find((block) => item.key === block.id || item.key.startsWith(`${block.id}-`));
    if (!source || source.recurrence) return true;
    return dateKey <= inclusiveEndKey(source);
  });
  const lunch = data.settings.lunchBreak;
  const weekday = new Date(`${dateKey}T12:00:00-03:00`).getUTCDay();
  const open = dayRanges(data.settings.schedule, dateKey).length > 0;
  const allDayBlocked = items.some((item) => item.kind === "block" && item.allDay);
  if (open && !allDayBlocked && lunch?.enabled && lunchAppliesOn(lunch, weekday) && !items.some((item) => item.kind === "lunch")) {
    items.push({
      key: `lunch-${dateKey}`,
      reason: "Almoço",
      start: parseClock(lunch.startTime),
      end: parseClock(lunch.endTime),
      allDay: false,
      kind: "lunch",
    });
  }
  return items.sort((a, b) => a.start - b.start);
}

function inListPeriod(
  appointment: Appointment,
  period: ListPeriod,
  todayKey: string,
  customStart: string,
  customEnd: string,
) {
  const key = recifeDateKey(appointment.startAt);
  if (period === "todos") return true;
  if (period === "proximos") return key >= todayKey;
  if (period === "hoje") return key === todayKey;
  if (period === "semana") {
    const bounds = periodBounds("semana", todayKey);
    return key >= bounds.start && key <= bounds.end;
  }
  if (period === "mes") {
    const bounds = periodBounds("mes", todayKey);
    return key >= bounds.start && key <= bounds.end;
  }
  const start = customStart || todayKey;
  const end = customEnd || customStart || todayKey;
  return key >= start && key <= end;
}

export default function AgendaPage() {
  const data = useAppData();
  const todayKey = recifeDateKey();
  const isMobile = useSyncExternalStore(subscribeMobile, getMobile, getServerMobile);
  const [viewOverride, setViewOverride] = useState<AgendaView | null>(null);
  const view = viewOverride ?? (isMobile ? "dia" : "lista");
  const setView = setViewOverride;
  const [dateKey, setDateKey] = useState(todayKey);
  const [listPeriod, setListPeriod] = useState<ListPeriod>("proximos");
  const [customStart, setCustomStart] = useState(todayKey);
  const [customEnd, setCustomEnd] = useState(todayKey);
  const [bucketFilter, setBucketFilter] = useState<Bucket | "todos">("todos");
  const [query, setQuery] = useState("");
  const [blocksOpen, setBlocksOpen] = useState(false);
  const [blockFilter, setBlockFilter] = useState<"todos" | "ativos" | "futuros">("todos");
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [preset, setPreset] = useState<{ date?: string; startTime?: string }>({});

  const weekStart = startOfWeekKey(dateKey);
  const weekEnd = addDateKey(weekStart, 6);
  const weekDays = Array.from({ length: 7 }, (_, index) => addDateKey(weekStart, index));

  const ranged = useMemo(() => {
    return data.appointments
      .filter((appointment) => {
        const key = recifeDateKey(appointment.startAt);
        if (view === "dia") return key === dateKey;
        if (view === "semana") return key >= weekStart && key <= weekEnd;
        return inListPeriod(appointment, listPeriod, todayKey, customStart, customEnd);
      })
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  }, [customEnd, customStart, data.appointments, dateKey, listPeriod, todayKey, view, weekEnd, weekStart]);

  const searched = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return ranged.filter((appointment) => matchesQuery(appointment, data, term));
  }, [data, query, ranged]);

  const counts = useMemo(() => {
    const tally = { confirmed: 0, pending: 0, cancelled: 0, no_show: 0 };
    for (const appointment of searched) tally[bucket(appointment.status)] += 1;
    return tally;
  }, [searched]);

  const visible = useMemo(() => {
    return searched.filter((appointment) => bucketFilter === "todos" || bucket(appointment.status) === bucketFilter);
  }, [bucketFilter, searched]);

  const listDays = useMemo(() => {
    const keys = new Set<string>();
    for (const appointment of visible) keys.add(recifeDateKey(appointment.startAt));
    return [...keys].sort();
  }, [visible]);

  const blockGroups = useMemo(() => manualBlockGroups(data.blockedPeriods, todayKey), [data.blockedPeriods, todayKey]);
  const blockCounts = useMemo(() => {
    const active = blockGroups.filter((group) => group.startKey <= todayKey).length;
    return { todos: blockGroups.length, ativos: active, futuros: blockGroups.length - active };
  }, [blockGroups, todayKey]);
  const visibleBlocks = useMemo(() => {
    if (blockFilter === "ativos") return blockGroups.filter((group) => group.startKey <= todayKey);
    if (blockFilter === "futuros") return blockGroups.filter((group) => group.startKey > todayKey);
    return blockGroups;
  }, [blockFilter, blockGroups, todayKey]);
  const blockFilters = [
    { id: "todos" as const, label: "Todos", count: blockCounts.todos },
    { id: "ativos" as const, label: "Ativos", count: blockCounts.ativos },
    { id: "futuros" as const, label: "Futuros", count: blockCounts.futuros },
  ];

  const openDetail = (appointment: Appointment) => {
    setSelected(appointment);
    setDetailOpen(true);
  };

  const openCreate = (nextPreset?: { date?: string; startTime?: string }) => {
    setEditing(null);
    setPreset(nextPreset ?? { date: dateKey });
    setFormOpen(true);
  };

  const openEdit = (appointment: Appointment) => {
    setDetailOpen(false);
    setEditing(appointment);
    setFormOpen(true);
  };

  const confirmAppointment = (appointment: Appointment) => {
    const customer = data.customers.find((item) => item.id === appointment.customerId);
    const firstName = customer?.name?.split(" ")[0] ?? "";
    const message = `Oi, ${firstName}! Seu agendamento foi confirmado para ${formatDateBR(recifeDateKey(appointment.startAt))} às ${recifeClock(appointment.startAt)}.`;
    if (customer?.phone) {
      window.open(whatsappUrl(customer.phone, message), "_blank", "noopener,noreferrer");
    }
    void dataStore.updateAppointmentStatus(appointment.id, "confirmed", "Agendamento confirmado").then(
      () => toast.success("Agendamento confirmado"),
      (error: unknown) =>
        toast.error(
          error instanceof Error && error.message.startsWith("Google Agenda")
            ? error.message
            : "Não consegui confirmar o agendamento.",
        ),
    );
  };

  const shift = (direction: number) => {
    setDateKey(addDateKey(dateKey, view === "dia" ? direction : direction * 7));
  };

  const filters = [
    { id: "todos" as const, label: "Todos", count: searched.length },
    { id: "confirmed" as const, label: "Confirmados", count: counts.confirmed },
    { id: "pending" as const, label: "Pendentes", count: counts.pending },
    { id: "cancelled" as const, label: "Cancelados", count: counts.cancelled },
    { id: "no_show" as const, label: "Ausentes", count: counts.no_show },
  ];

  const subtitle =
    view === "lista"
      ? PERIOD_LABEL[listPeriod]
      : view === "dia"
        ? `${formatDateBR(dateKey)} · ${recifeLongDate(dateKey)}`
        : `${formatDateBR(weekStart)} a ${formatDateBR(weekEnd)}`;

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium">Agendamentos</h1>
          <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-10" asChild>
            <Link href="/admin/bloqueios">
              <Ban className="h-4 w-4" />
              Bloquear horário
            </Link>
          </Button>
          <Button className="h-10" onClick={() => openCreate()}>
            <Plus className="h-4 w-4" />
            Novo agendamento
          </Button>
        </div>
      </div>

      <section className="catalog-panel space-y-4">
        <div className="agenda-toolbar">
          {view === "lista" ? (
            <>
              <Select value={listPeriod} onValueChange={(value) => setListPeriod(value as ListPeriod)}>
                <SelectTrigger className="h-10 w-[11.5rem]" aria-label="Período da lista">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(PERIOD_LABEL) as ListPeriod[]).map((period) => (
                    <SelectItem key={period} value={period}>
                      {PERIOD_LABEL[period]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {listPeriod === "personalizado" ? (
                <>
                  <label className="agenda-date-field">
                    <span>{formatDateBR(customStart)}</span>
                    <input
                      type="date"
                      lang="pt-BR"
                      value={customStart}
                      onChange={(event) => setCustomStart(event.target.value)}
                      aria-label="Data inicial"
                    />
                  </label>
                  <label className="agenda-date-field">
                    <span>{formatDateBR(customEnd)}</span>
                    <input
                      type="date"
                      lang="pt-BR"
                      value={customEnd}
                      onChange={(event) => setCustomEnd(event.target.value)}
                      aria-label="Data final"
                    />
                  </label>
                </>
              ) : null}
            </>
          ) : (
            <>
              <Button type="button" size="icon" variant="outline" className="h-10 w-10" aria-label="Período anterior" onClick={() => shift(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" className="h-10" onClick={() => setDateKey(todayKey)}>
                Hoje
              </Button>
              <Button type="button" size="icon" variant="outline" className="h-10 w-10" aria-label="Próximo período" onClick={() => shift(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <label className="agenda-date-field">
                <span>{formatDateBR(dateKey)}</span>
                <input
                  type="date"
                  lang="pt-BR"
                  value={dateKey}
                  onChange={(event) => setDateKey(event.target.value)}
                  aria-label="Selecionar data"
                />
              </label>
            </>
          )}
          <div className="agenda-segmented" role="tablist" aria-label="Visualização">
            {(["lista", "dia", "semana"] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={view === item}
                onClick={() => setView(item)}
              >
                {VIEW_LABEL[item]}
              </button>
            ))}
          </div>
          <div className="agenda-search">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted-foreground)]" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por cliente ou serviço"
              aria-label="Buscar por cliente ou serviço"
              className="h-10 pl-9"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={bucketFilter === item.id}
              onClick={() => setBucketFilter(item.id)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium",
                bucketFilter === item.id ? "bg-[#6E1F28] text-[#F8F1EC]" : "bg-[#F3E7DF] text-[#3A2321]",
              )}
            >
              {item.label}
              <span className="text-xs">{item.count}</span>
            </button>
          ))}
        </div>
      </section>

      {view === "lista" ? (
        <>
          <section className="catalog-panel">
            {listDays.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--color-muted-foreground)]">Nenhum agendamento neste período.</p>
            ) : (
              <>
                <div className="ui-table-wrap hidden md:block">
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>Horário</th>
                        <th>Cliente</th>
                        <th>Serviço</th>
                        <th>Valor</th>
                        <th>Status</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {listDays.map((day) => {
                        const appointments = visible.filter((appointment) => recifeDateKey(appointment.startAt) === day);
                        return (
                          <Fragment key={day}>
                            <tr>
                              <td colSpan={6} className="pt-4 text-sm font-medium text-[var(--color-primary)]">
                                {formatDateBR(day)} · {recifeLongDate(day)}
                              </td>
                            </tr>
                            {appointments.map((appointment) => (
                              <AppointmentRow
                                key={appointment.id}
                                appointment={appointment}
                                data={data}
                                onOpen={openDetail}
                                onEdit={openEdit}
                                onConfirm={confirmAppointment}
                              />
                            ))}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-5 md:hidden">
                  {listDays.map((day) => (
                    <div key={day}>
                      <h2 className="mb-2 text-sm font-medium text-[var(--color-primary)]">
                        {formatDateBR(day)} · {recifeLongDate(day)}
                      </h2>
                      <ul className="space-y-2">
                        {visible
                          .filter((appointment) => recifeDateKey(appointment.startAt) === day)
                          .map((appointment) => (
                            <li key={appointment.id}>
                              <button type="button" className="customer-card w-full text-left" onClick={() => openDetail(appointment)}>
                                <p className="font-medium">
                                  {data.customers.find((item) => item.id === appointment.customerId)?.name ?? "Cliente"}
                                </p>
                                <p className="text-sm text-[var(--color-muted-foreground)]">
                                  {recifeClock(appointment.startAt)} ·{" "}
                                  {data.services.find((item) => item.id === appointment.serviceId)?.name ?? "Serviço"}
                                </p>
                                <div className="mt-2">
                                  <AppointmentStatusPill status={appointment.status} />
                                </div>
                              </button>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="catalog-panel">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 text-left"
              aria-expanded={blocksOpen}
              onClick={() => setBlocksOpen((open) => !open)}
            >
              <span className="text-sm font-medium text-[var(--color-primary)]">Bloqueios</span>
              <ChevronDown className={cn("h-4 w-4 transition-transform", blocksOpen && "rotate-180")} aria-hidden />
            </button>
            {blocksOpen ? (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  {blockFilters.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={blockFilter === item.id}
                      onClick={() => setBlockFilter(item.id)}
                      className={cn(
                        "inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium",
                        blockFilter === item.id ? "bg-[#6E1F28] text-[#F8F1EC]" : "bg-[#F3E7DF] text-[#3A2321]",
                      )}
                    >
                      {item.label}
                      <span className="text-xs">{item.count}</span>
                    </button>
                  ))}
                </div>
                {visibleBlocks.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--color-muted-foreground)]">
                    {blockFilter === "ativos"
                      ? "Nenhum bloqueio ativo."
                      : blockFilter === "futuros"
                        ? "Nenhum bloqueio futuro."
                        : "Nenhum bloqueio ativo ou futuro."}
                  </p>
                ) : (
                  <div className="ui-table-wrap mt-3">
                    <table className="ui-table agenda-block-table">
                      <thead>
                        <tr>
                          <th>Nome</th>
                          <th>Data início</th>
                          <th>Data fim</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleBlocks.map((group) => {
                          const active = group.startKey <= todayKey;
                          return (
                            <tr key={group.key}>
                              <td className="font-medium">{group.reason}</td>
                              <td>{formatDateBR(group.startKey)}</td>
                              <td>{group.openEnded ? "Sem fim" : formatDateBR(group.endKey)}</td>
                              <td>
                                <span className={cn("agenda-block-chip", active ? "is-active" : "is-future")}>
                                  {active ? "Ativo" : "Futuro"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : null}
            <p className="mt-3 text-sm">
              <Link href="/admin/bloqueios" className="font-medium text-[var(--color-primary)]">
                Gerenciar bloqueios
              </Link>
            </p>
          </section>
        </>
      ) : (
        <section className="catalog-panel">
          <DayWeekGrid
            days={view === "semana" ? weekDays : [dateKey]}
            todayKey={todayKey}
            data={data}
            appointments={visible}
            onOpen={openDetail}
            onCreate={openCreate}
          />
        </section>
      )}

      <AppointmentDetailDialog
        appointment={selected ? data.appointments.find((item) => item.id === selected.id) ?? selected : null}
        data={data}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={openEdit}
        onConfirm={confirmAppointment}
      />

      <AppointmentFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        appointment={editing}
        data={data}
        preset={preset}
        onSaved={() => toast.success(editing ? "Agendamento atualizado" : "Agendamento criado")}
      />
    </div>
  );
}

function AppointmentRow({
  appointment,
  data,
  onOpen,
  onEdit,
  onConfirm,
}: {
  appointment: Appointment;
  data: AppData;
  onOpen: (appointment: Appointment) => void;
  onEdit: (appointment: Appointment) => void;
  onConfirm: (appointment: Appointment) => void;
}) {
  const customer = data.customers.find((item) => item.id === appointment.customerId);
  const service = data.services.find((item) => item.id === appointment.serviceId);
  return (
    <tr className="customer-row cursor-pointer" onClick={() => onOpen(appointment)}>
      <td className="whitespace-nowrap">
        {recifeClock(appointment.startAt)} – {recifeClock(appointment.endAt)}
      </td>
      <td className="font-medium">{customer?.name ?? "Cliente"}</td>
      <td>{appointmentServiceNames(appointment.notes, service?.name).join(", ") || "—"}</td>
      <td className="whitespace-nowrap font-medium text-[var(--color-primary)]">
        {formatAppointmentAmount(appointment.totalPrice, service?.priceOnRequest)}
      </td>
      <td>
        <AppointmentStatusPill status={appointment.status} />
      </td>
      <td>
        <div className="flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
          {appointment.status === "pending_payment" ? (
            <Button size="sm" onClick={() => onConfirm(appointment)}>
              Confirmar
            </Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={() => onEdit(appointment)}>
            Editar
          </Button>
        </div>
      </td>
    </tr>
  );
}

function overlapsMinute(start: number, end: number, minute: number, step: number) {
  return minute < end && minute + step > start;
}

function allDaySourceKey(blockKey: string, dateKey: string) {
  return blockKey.endsWith(`-${dateKey}`) ? blockKey.slice(0, -(dateKey.length + 1)) : blockKey;
}

function blockSpansMultipleDays(data: AppData, blockKey: string, dateKey: string) {
  const source = data.blockedPeriods.find((block) => block.id === allDaySourceKey(blockKey, dateKey));
  if (!source) return false;
  return recifeDateKey(source.startAt) < inclusiveEndKey(source);
}

function allDaySpans(days: string[], data: AppData) {
  const spans: { start: number; end: number; reason: string; key: string }[] = [];
  days.forEach((day, index) => {
    const block = calendarBlocks(data, day).find((item) => item.kind === "block" && item.allDay);
    if (!block || !blockSpansMultipleDays(data, block.key, day)) return;
    const key = allDaySourceKey(block.key, day);
    const previous = spans[spans.length - 1];
    if (previous && previous.end === index - 1 && previous.key === key) {
      previous.end = index;
      return;
    }
    spans.push({ start: index, end: index, reason: block.reason, key });
  });
  return spans;
}

function DayWeekGrid({
  days,
  todayKey,
  data,
  appointments,
  onOpen,
  onCreate,
}: {
  days: string[];
  todayKey: string;
  data: AppData;
  appointments: Appointment[];
  onOpen: (appointment: Appointment) => void;
  onCreate: (preset: { date: string; startTime: string }) => void;
}) {
  const bounds = days.map((day) => dayBounds(data.settings.schedule, day));
  const start = Math.min(...bounds.map((item) => item.start), 8 * 60);
  const end = Math.max(...bounds.map((item) => item.end), 19 * 60);
  const hours: number[] = [];
  for (let minute = start; minute <= end; minute += 60) hours.push(minute);
  const height = (end - start) * PX;
  const nowKey = recifeDateKey();
  const nowMin = recifeMinutes(new Date());
  const step = Math.max(15, data.settings.slotIntervalMinutes || 30);
  const columns = `4.5rem repeat(${days.length}, minmax(${days.length === 1 ? "12rem" : "8rem"}, 1fr))`;
  const spans = allDaySpans(days, data);
  const headRef = useRef<HTMLDivElement>(null);
  const [headHeight, setHeadHeight] = useState(58);

  useLayoutEffect(() => {
    const node = headRef.current;
    if (!node) return;
    const update = () => setHeadHeight(node.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [days]);

  return (
    <div className={cn("agenda-calendar", days.length === 1 && "is-day")}>
      <ul className="agenda-legend" aria-label="Legenda do calendário">
        <li className="is-confirmed"><CircleCheck aria-hidden /> Confirmado</li>
        <li className="is-pending"><Clock aria-hidden /> Pendente</li>
        <li className="is-cancelled"><CircleX aria-hidden /> Cancelado</li>
        <li className="is-absent"><CircleMinus aria-hidden /> Ausente</li>
        <li className="is-block"><Lock aria-hidden /> Bloqueio</li>
        <li className="is-lunch"><Coffee aria-hidden /> Almoço</li>
        <li className="is-closed">Fora do expediente</li>
        <li className="is-free">Disponível</li>
      </ul>
      <div className="agenda-calendar-scroll" style={{ ["--agenda-head-h" as string]: `${headHeight}px` }}>
      <div className={cn("agenda-grid", days.length === 1 && "is-day")} style={{ gridTemplateColumns: columns }}>
        <div className="agenda-grid-corner" />
        {days.map((day, index) => {
          const allDay = calendarBlocks(data, day).find((item) => item.kind === "block" && item.allDay);
          const multiDay = Boolean(allDay && blockSpansMultipleDays(data, allDay.key, day));
          return (
            <div
              key={day}
              ref={index === 0 ? headRef : undefined}
              className={cn("agenda-grid-head", day === todayKey && "is-today", allDay && !multiDay && "is-allday")}
            >
              <span>{weekdayShort(day)}</span>
              <strong>{formatDateBR(day)}</strong>
              {allDay && !multiDay ? (
                <em>
                  <Lock aria-hidden />
                  {allDay.reason}
                </em>
              ) : null}
            </div>
          );
        })}
        {spans.length > 0 ? (
          <>
            <div className="agenda-span-gutter" />
            {days.map((day, index) => {
              const span = spans.find((item) => index >= item.start && index <= item.end);
              if (span && span.start !== index) return null;
              if (!span) return <div key={`span-${day}`} className="agenda-span-slot" style={{ gridColumn: index + 2 }} />;
              return (
                <div
                  key={`${span.key}-${span.start}`}
                  className="agenda-span-band"
                  style={{ gridColumn: `${index + 2} / span ${span.end - span.start + 1}` }}
                >
                  <Lock aria-hidden />
                  {span.reason}
                </div>
              );
            })}
          </>
        ) : null}
        <div className="agenda-grid-hours" style={{ height }}>
          {hours.map((minute) => (
            <span key={minute} style={{ top: (minute - start) * PX }}>
              {clockFromMinutes(minute)}
            </span>
          ))}
        </div>
        {days.map((day) => {
          const dayAppointments = appointmentsOnDay(appointments, day);
          const blocks = calendarBlocks(data, day);
          const allDayBlocks = blocks.filter((block) => block.allDay);
          const timedBlocks = blocks.filter((block) => !block.allDay);
          const ranges = dayRanges(data.settings.schedule, day);
          const occupying = appointmentsOnDay(data.appointments, day).filter((appointment) =>
            OCCUPYING_STATUSES.includes(appointment.status),
          );
          return (
            <div
              key={day}
              className={cn("agenda-grid-col", day === todayKey && "is-today", allDayBlocks.length > 0 && "is-allday")}
              style={{ height }}
            >
              {hours.map((minute) => (
                <i key={minute} className="agenda-hour-line" style={{ top: (minute - start) * PX }} />
              ))}
              {ranges.length === 0 && allDayBlocks.length === 0 ? <div className="agenda-closed">Fechado</div> : null}
              {allDayBlocks.length > 0 ? <div className="agenda-allday-shade" /> : null}
              {ranges.length > 0 && allDayBlocks.length === 0
                ? closedBands(start, end, ranges).map((band) => (
                    <div
                      key={`${band.start}-${band.end}`}
                      className="agenda-closed-band"
                      style={{ top: (band.start - start) * PX, height: (band.end - band.start) * PX }}
                    />
                  ))
                : null}
              {timedBlocks.map((block) => (
                <div
                  key={block.key}
                  className={cn("agenda-block-event", block.kind === "lunch" ? "is-lunch" : "is-manual")}
                  style={{
                    top: Math.max(0, block.start - start) * PX,
                    height: Math.max(16, (Math.min(end, block.end) - Math.max(start, block.start)) * PX),
                  }}
                >
                  {block.kind === "lunch" ? <Coffee aria-hidden /> : <Lock aria-hidden />}
                  <span>{block.reason}</span>
                </div>
              ))}
              {ranges.flatMap((range) => {
                const slots = [];
                for (let minute = range.start; minute + step <= range.end; minute += step) {
                  const busy =
                    occupying.some((appointment) =>
                      overlapsMinute(recifeMinutes(appointment.startAt), recifeMinutes(appointment.endAt), minute, step),
                    ) || blocks.some((block) => overlapsMinute(block.start, block.end, minute, step));
                  if (busy || !minuteInRanges(minute, ranges)) continue;
                  slots.push(
                    <button
                      key={minute}
                      type="button"
                      className="agenda-free-slot"
                      style={{ top: (minute - start) * PX, height: step * PX }}
                      aria-label={`Novo agendamento em ${day} às ${clockFromMinutes(minute)}`}
                      onClick={() => onCreate({ date: day, startTime: clockFromMinutes(minute) })}
                    />,
                  );
                }
                return slots;
              })}
              {dayAppointments.map((appointment) => {
                const top = (recifeMinutes(appointment.startAt) - start) * PX;
                const duration = Math.max(
                  1,
                  Math.round((new Date(appointment.endAt).getTime() - new Date(appointment.startAt).getTime()) / 60000),
                );
                const customer = data.customers.find((item) => item.id === appointment.customerId);
                const service = data.services.find((item) => item.id === appointment.serviceId);
                const Icon = STATUS_ICON[appointment.status];
                return (
                  <button
                    key={appointment.id}
                    type="button"
                    className={cn("agenda-event", `is-${appointment.status}`, duration < 50 && "is-compact")}
                    style={{ top, height: Math.max(22, duration * PX) }}
                    title={`${recifeClock(appointment.startAt)} – ${recifeClock(appointment.endAt)} · ${customer?.name ?? "Cliente"} · ${service?.name ?? "Serviço"} · ${statusLabel(appointment.status)}`}
                    onClick={() => onOpen(appointment)}
                  >
                    <span className="agenda-event-time">
                      {recifeClock(appointment.startAt)} – {recifeClock(appointment.endAt)}
                    </span>
                    <strong>{customer?.name ?? "Cliente"}</strong>
                    <span className="agenda-event-service">{service?.name ?? "Serviço"}</span>
                    <span className="agenda-event-status">
                      <Icon aria-hidden />
                      {statusLabel(appointment.status)}
                    </span>
                  </button>
                );
              })}
              {day === nowKey && nowMin >= start && nowMin <= end ? (
                <div className="agenda-now" style={{ top: (nowMin - start) * PX }} aria-hidden />
              ) : null}
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}

function closedBands(start: number, end: number, ranges: { start: number; end: number }[]) {
  const bands: { start: number; end: number }[] = [];
  let cursor = start;
  for (const range of ranges) {
    if (range.start > cursor) bands.push({ start: cursor, end: Math.min(range.start, end) });
    cursor = Math.max(cursor, range.end);
  }
  if (cursor < end) bands.push({ start: cursor, end });
  return bands.filter((band) => band.end > band.start);
}
