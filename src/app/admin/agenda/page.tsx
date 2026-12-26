"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  addDays,
  endOfWeek,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  startOfWeek,
} from "date-fns";
import {
  Ban,
  CalendarDays,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppointmentDetailDialog } from "@/components/admin/appointment-detail-dialog";
import { AppointmentFormDialog } from "@/components/admin/appointment-form-dialog";
import { AppointmentTable } from "@/components/admin/appointment-table";
import { agendaBlockRows } from "@/lib/agenda-blocks";
import { cn } from "@/lib/utils";
import type { Appointment, AppointmentStatus } from "@/types";

type Range = "hoje" | "amanha" | "semana" | "todos";
type Bucket = "confirmed" | "pending" | "cancelled" | "no_show";

const RANGES: { id: Range; label: string }[] = [
  { id: "hoje", label: "Hoje" },
  { id: "amanha", label: "Amanhã" },
  { id: "semana", label: "Esta semana" },
  { id: "todos", label: "Todos" },
];

function bucket(status: AppointmentStatus): Bucket {
  if (status === "confirmed" || status === "completed") return "confirmed";
  if (status === "cancelled") return "cancelled";
  if (status === "no_show") return "no_show";
  return "pending";
}

function inRange(startAt: string, range: Range, today: Date) {
  const start = parseISO(startAt);
  if (range === "hoje") return isSameDay(start, today);
  if (range === "amanha") return isSameDay(start, addDays(today, 1));
  if (range === "semana") {
    return isWithinInterval(start, {
      start: startOfWeek(today, { weekStartsOn: 1 }),
      end: endOfWeek(today, { weekStartsOn: 1 }),
    });
  }
  return true;
}

export default function AgendaPage() {
  const data = useAppData();
  const [range, setRange] = useState<Range>("hoje");
  const [bucketFilter, setBucketFilter] = useState<Bucket | "todos">("todos");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);

  const ranged = useMemo(() => {
    const today = startOfDay(new Date());
    return data.appointments
      .filter((appointment) => inRange(appointment.startAt, range, today))
      .sort((a, b) => parseISO(a.startAt).getTime() - parseISO(b.startAt).getTime());
  }, [data.appointments, range]);

  const counts = useMemo(() => {
    const tally = { confirmed: 0, pending: 0, cancelled: 0, no_show: 0 };
    for (const appointment of ranged) tally[bucket(appointment.status)] += 1;
    return tally;
  }, [ranged]);

  const blocks = useMemo(
    () => agendaBlockRows(data.blockedPeriods, range, startOfDay(new Date())),
    [data.blockedPeriods, range],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return ranged.filter((appointment) => {
      if (bucketFilter !== "todos" && bucket(appointment.status) !== bucketFilter) return false;
      if (!term) return true;
      const customer = data.customers.find((item) => item.id === appointment.customerId);
      const service = data.services.find((item) => item.id === appointment.serviceId);
      return `${customer?.name ?? ""} ${service?.name ?? ""}`.toLocaleLowerCase("pt-BR").includes(term);
    });
  }, [ranged, bucketFilter, query, data.customers, data.services]);

  const cards = [
    {
      id: "confirmed" as const,
      label: "Confirmados",
      value: counts.confirmed,
      icon: CircleCheck,
      iconClass: "bg-[#AFC8A4] text-[#3A2321]",
    },
    {
      id: "pending" as const,
      label: "Pendentes",
      value: counts.pending,
      icon: Clock,
      iconClass: "bg-[#E7C27A] text-[#3A2321]",
    },
    {
      id: "cancelled" as const,
      label: "Cancelados",
      value: counts.cancelled,
      icon: CircleX,
      iconClass: "bg-[#D98C8C] text-[#3A2321]",
    },
    {
      id: "no_show" as const,
      label: "Ausentes",
      value: counts.no_show,
      icon: CircleMinus,
      iconClass: "bg-[#B9A7B0] text-[#3A2321]",
    },
  ];

  const openDetail = (appointment: Appointment) => {
    setSelected(appointment);
    setDetailOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (appointment: Appointment) => {
    setDetailOpen(false);
    setEditing(appointment);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display">Agendamentos</h1>
          <p className="mt-2 text-sm text-[#6B5550]">
            Gerencie os agendamentos, status e detalhes dos seus clientes.
          </p>
        </div>
        <Button onClick={openCreate} className="h-11 px-4 shadow-sm">
          <Plus className="h-4 w-4" />
          Novo agendamento
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.id} className="flex items-center gap-4 rounded-2xl bg-white px-4 py-4 shadow-[0_1px_2px_rgba(48,21,14,0.04)]">
              <span className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full", card.iconClass)}>
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm text-[#6B5550]">{card.label}</p>
                <p className="font-display text-3xl leading-none text-[#3A2321]">{card.value}</p>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <FilterChip
          active={bucketFilter === "todos"}
          label="Todos"
          count={ranged.length}
          onClick={() => setBucketFilter("todos")}
        />
        {cards.map((card) => (
          <FilterChip
            key={card.id}
            active={bucketFilter === card.id}
            label={card.label}
            count={card.value}
            onClick={() => setBucketFilter(card.id)}
          />
        ))}

        <div className="ml-auto flex w-full flex-wrap items-center gap-2 lg:w-auto">
          <div className="relative min-w-[220px] flex-1 lg:w-[280px] lg:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5550]" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por cliente ou serviço..."
              aria-label="Buscar por cliente ou serviço"
              className="h-11 rounded-2xl border-[#C9AFA2] bg-[#F3E7DF] pl-9 shadow-none"
            />
          </div>

          <Select value={range} onValueChange={(value) => setRange(value as Range)}>
            <SelectTrigger className="h-11 w-[148px] rounded-2xl border-[#C9AFA2] bg-[#F3E7DF] shadow-none" aria-label="Período">
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#6B5550]" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {blocks.length > 0 ? (
        <ul className="space-y-2">
          {blocks.map((block) => (
            <li
              key={block.key}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#6B4E3A] bg-[#F3E7DF] px-4 py-3 text-sm text-[#3A2321]"
            >
              <Ban className="h-4 w-4 shrink-0 text-[#6B4E3A]" aria-hidden />
              <span className="font-medium">{block.when}</span>
              <span className="min-w-0 flex-1">{block.reason}</span>
              <Link href="/admin/bloqueios" className="text-xs font-semibold uppercase tracking-wide text-[#6B4E3A]">
                Bloqueio
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {visible.length === 0 ? (
        <p className="rounded-2xl px-4 py-12 text-center text-sm text-[#6B5550]">
          Nenhum agendamento nesse filtro.
        </p>
      ) : (
        <AppointmentTable
          appointments={visible}
          data={data}
          onOpen={openDetail}
          onEdit={openEdit}
          showDate={range === "semana" || range === "todos"}
        />
      )}

      <AppointmentDetailDialog
        appointment={selected ? data.appointments.find((item) => item.id === selected.id) ?? selected : null}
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

function FilterChip({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium",
        active ? "bg-[#6E1F28] text-[#F8F1EC]" : "bg-[#F3E7DF] text-[#3A2321]",
      )}
    >
      {label}
      <span
        className={cn(
          "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs",
          active ? "bg-[#4E1219] text-[#F8F1EC]" : "bg-[#E8D4C8] text-[#6B5550]",
        )}
      >
        {count}
      </span>
    </button>
  );
}
