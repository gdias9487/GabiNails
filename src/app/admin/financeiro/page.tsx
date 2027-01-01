"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppData } from "@/hooks/use-app-data";
import { formatCurrency } from "@/lib/formatters";
import type { Appointment } from "@/types";

type PeriodPreset = "month" | "days30" | "year" | "all" | "custom";

const PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: "month", label: "Este mês" },
  { id: "days30", label: "30 dias" },
  { id: "year", label: "Este ano" },
  { id: "all", label: "Tudo" },
  { id: "custom", label: "Personalizado" },
];

const CLOSED = new Set(["cancelled", "no_show", "expired"]);
const BORDO = "#530f0e";
const PINK = "#f3a0aa";
const ROSE = "#f3a0aa";
const MUTED = "#6b4e3a";
const LINE = "#6b4e3a";
const CREAM = "#f8e5d7";

function isOpen(appointment: Appointment) {
  return !CLOSED.has(appointment.status);
}

function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

function parseKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function resolvePeriod(preset: PeriodPreset, startDate: string, endDate: string) {
  const now = new Date();
  if (preset === "all") return { start: null as Date | null, end: null as Date | null, label: "Todo o período" };
  if (preset === "days30") {
    const start = startOfDay(now);
    start.setDate(start.getDate() - 29);
    return { start, end: endOfDay(now), label: "Últimos 30 dias" };
  }
  if (preset === "year") {
    return {
      start: new Date(now.getFullYear(), 0, 1),
      end: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999),
      label: `Ano ${now.getFullYear()}`,
    };
  }
  if (preset === "custom") {
    const today = dayKey(now);
    const startKey = startDate || `${today.slice(0, 8)}01`;
    const endKey = endDate || today;
    const [from, to] = startKey <= endKey ? [startKey, endKey] : [endKey, startKey];
    const same = from === to;
    const label = same
      ? format(parseKey(from), "d 'de' MMMM", { locale: ptBR })
      : `${format(parseKey(from), "dd/MM/yyyy")} — ${format(parseKey(to), "dd/MM/yyyy")}`;
    return { start: startOfDay(parseKey(from)), end: endOfDay(parseKey(to)), label };
  }
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const label = format(start, "MMMM yyyy", { locale: ptBR });
  return {
    start,
    end: endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    label: label.charAt(0).toUpperCase() + label.slice(1),
  };
}

function inPeriod(appointment: Appointment, start: Date | null, end: Date | null) {
  const when = new Date(appointment.startAt);
  if (start && when < start) return false;
  if (end && when > end) return false;
  return true;
}

function eachDay(start: Date, end: Date) {
  const days: Date[] = [];
  const cursor = startOfDay(start);
  const last = startOfDay(end);
  while (cursor <= last) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function eachMonth(start: Date, end: Date) {
  const months: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cursor <= last) {
    months.push(new Date(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return months;
}

function monthLabel(date: Date) {
  const text = format(date, "MMM", { locale: ptBR }).replace(".", "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function axisMoney(value: number) {
  if (Math.abs(value) >= 1000) {
    const mil = value / 1000;
    const digits = mil >= 10 ? 0 : 1;
    return `R$ ${mil.toFixed(digits)} mil`;
  }
  return `R$ ${Math.round(value)}`;
}

function tipStyle() {
  return {
    background: CREAM,
    border: `1px solid ${LINE}`,
    borderRadius: 12,
    color: "#30150e",
    fontSize: 12,
    boxShadow: "4px 4px 0 rgba(110, 31, 40, 0.12)",
  };
}

export default function FinanceiroPage() {
  const data = useAppData();
  const [ready, setReady] = useState(false);
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  useEffect(() => setReady(true), []);

  const period = useMemo(() => resolvePeriod(preset, startDate, endDate), [preset, startDate, endDate]);

  const open = useMemo(
    () => data.appointments.filter((appointment) => isOpen(appointment) && inPeriod(appointment, period.start, period.end)),
    [data.appointments, period],
  );

  const totals = useMemo(() => {
    const total = open.reduce((sum, appointment) => sum + appointment.totalPrice, 0);
    const deposit = open.reduce((sum, appointment) => sum + appointment.depositAmount, 0);
    return { count: open.length, total, deposit, rest: Math.max(0, total - deposit) };
  }, [open]);

  const series = useMemo(() => {
    const now = new Date();
    let buckets: { label: string; from: Date; to: Date }[];
    if (!period.start || !period.end) {
      const dated = open.map((appointment) => new Date(appointment.startAt)).sort((a, b) => a.getTime() - b.getTime());
      const from = dated[0] ?? new Date(now.getFullYear(), now.getMonth() - 5, 1);
      const to = dated[dated.length - 1] ?? now;
      buckets = eachMonth(from, to).map((month) => ({
        label: monthLabel(month),
        from: month,
        to: new Date(month.getFullYear(), month.getMonth() + 1, 1),
      }));
    } else {
      const span = Math.round((startOfDay(period.end).getTime() - startOfDay(period.start).getTime()) / 86400000);
      buckets =
        span <= 45
          ? eachDay(period.start, period.end).map((day) => ({
              label: format(day, "d/M"),
              from: startOfDay(day),
              to: new Date(startOfDay(day).getTime() + 86400000),
            }))
          : eachMonth(period.start, period.end).map((month) => ({
              label: monthLabel(month),
              from: month,
              to: new Date(month.getFullYear(), month.getMonth() + 1, 1),
            }));
    }
    return buckets.map((bucket) => {
      const inBucket = open.filter((appointment) => {
        const when = new Date(appointment.startAt);
        return when >= bucket.from && when < bucket.to;
      });
      const servicos = inBucket.reduce((sum, appointment) => sum + appointment.totalPrice, 0);
      const sinais = inBucket.reduce((sum, appointment) => sum + appointment.depositAmount, 0);
      return { label: bucket.label, servicos, sinais };
    });
  }, [open, period]);

  const byService = useMemo(() => {
    const names = new Map(data.services.map((service) => [service.id, service.name]));
    const sums = new Map<string, number>();
    for (const appointment of open) {
      const name = names.get(appointment.serviceId) ?? "Serviço";
      sums.set(name, (sums.get(name) ?? 0) + appointment.totalPrice);
    }
    return [...sums.entries()]
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [open, data.services]);

  const split = [
    { name: "Sinais", value: totals.deposit, color: BORDO },
    { name: "A receber", value: totals.rest, color: PINK },
  ].filter((item) => item.value > 0);

  const cards = [
    { label: "Agendamentos em aberto", value: String(totals.count) },
    { label: "Valor dos serviços", value: formatCurrency(totals.total) },
    { label: "Sinais", value: formatCurrency(totals.deposit) },
    { label: "A receber no atendimento", value: formatCurrency(totals.rest) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">Financeiro</h1>
        <p className="mt-2 text-sm text-[#f8e5d7]">
          Soma dos horários que ainda estão na agenda. Cancelados, ausentes e expirados ficam de fora.
        </p>
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl bg-[#f8e5d7] p-1 shadow-[0_1px_2px_rgba(48,21,14,0.04)]">
            {PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={preset === item.id}
                className={
                  preset === item.id
                    ? "rounded-lg bg-[#530f0e] px-3 py-1.5 text-xs font-medium text-[#f8e5d7]"
                    : "rounded-lg px-3 py-1.5 text-xs font-medium text-[#6b4e3a]"
                }
                onClick={() => {
                  if (item.id === "custom" && (!startDate || !endDate)) {
                    const today = dayKey(new Date());
                    setStartDate(`${today.slice(0, 8)}01`);
                    setEndDate(today);
                  }
                  setPreset(item.id);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          {preset === "custom" ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs font-medium text-[#f8e5d7]">
                De
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  className="mt-1 block rounded-lg border border-[#6b4e3a] bg-[#f8e5d7] px-3 py-2 text-sm text-[#30150e]"
                  onChange={(event) => setStartDate(event.target.value)}
                />
              </label>
              <label className="text-xs font-medium text-[#f8e5d7]">
                Até
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  className="mt-1 block rounded-lg border border-[#6b4e3a] bg-[#f8e5d7] px-3 py-2 text-sm text-[#30150e]"
                  onChange={(event) => setEndDate(event.target.value)}
                />
              </label>
            </div>
          ) : null}
          <p className="text-sm text-[#f8e5d7]">{period.label}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="rounded-2xl bg-[#f8e5d7] px-5 py-4 shadow-[0_1px_2px_rgba(48,21,14,0.04)]">
            <p className="text-sm text-[#6b4e3a]">{card.label}</p>
            <p className="mt-2 font-display text-3xl leading-none text-[#30150e]">{card.value}</p>
          </article>
        ))}
      </div>

      <section className="rounded-2xl bg-[#f8e5d7] p-4 shadow-[0_1px_2px_rgba(48,21,14,0.04)] sm:p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-[#30150e]">Sinais e serviços</h2>
            <p className="text-sm text-[#6b4e3a]">{period.label}, pelo dia do horário.</p>
          </div>
          <div className="flex gap-4 text-xs font-medium text-[#6b4e3a]">
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full" style={{ background: BORDO }} />
              Serviços
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full" style={{ background: ROSE }} />
              Sinais
            </span>
          </div>
        </div>
        <div className="h-64 w-full">
          {ready ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillServicos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={BORDO} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={BORDO} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="fillSinais" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={ROSE} stopOpacity={0.45} />
                    <stop offset="95%" stopColor={ROSE} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={LINE} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: MUTED, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  interval={series.length > 16 ? Math.ceil(series.length / 8) - 1 : 0}
                />
                <YAxis
                  tickFormatter={axisMoney}
                  tick={{ fill: MUTED, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  contentStyle={tipStyle()}
                  formatter={(value: number, name: string) => [
                    formatCurrency(Number(value)),
                    name === "servicos" ? "Serviços" : "Sinais",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="servicos"
                  stroke={BORDO}
                  fill="url(#fillServicos)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="sinais"
                  stroke={ROSE}
                  fill="url(#fillSinais)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : null}
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-2xl bg-[#f8e5d7] p-4 shadow-[0_1px_2px_rgba(48,21,14,0.04)] sm:p-5">
          <h2 className="font-display text-2xl text-[#30150e]">Por serviço</h2>
          <p className="mb-3 text-sm text-[#6b4e3a]">Quanto cada serviço soma na agenda aberta.</p>
          {byService.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6b4e3a]">Ainda não há horários para desenhar.</p>
          ) : ready ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byService} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={118}
                    tick={{ fill: MUTED, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(243, 160, 170, 0.25)" }}
                    contentStyle={tipStyle()}
                    formatter={(value: number) => [formatCurrency(Number(value)), "Serviços"]}
                  />
                  <Bar dataKey="total" fill={BORDO} radius={[0, 10, 10, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl bg-[#f8e5d7] p-4 shadow-[0_1px_2px_rgba(48,21,14,0.04)] sm:p-5">
          <h2 className="font-display text-2xl text-[#30150e]">O que já entrou</h2>
          <p className="mb-3 text-sm text-[#6b4e3a]">Sinal guardado e o que ainda chega no atendimento.</p>
          {split.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6b4e3a]">Ainda não há valor para dividir.</p>
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto]">
              <div className="relative h-56">
                {ready ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={split}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={62}
                        outerRadius={86}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {split.map((item) => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tipStyle()}
                        formatter={(value: number, name: string) => [formatCurrency(Number(value)), name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : null}
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <div className="text-center">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#6b4e3a]">Total</p>
                    <p className="font-display text-2xl leading-none text-[#30150e]">{formatCurrency(totals.total)}</p>
                  </div>
                </div>
              </div>
              <ul className="space-y-3 sm:min-w-40">
                {split.map((item) => (
                  <li key={item.name}>
                    <p className="flex items-center gap-2 text-sm text-[#6b4e3a]">
                      <i className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                      {item.name}
                    </p>
                    <p className="mt-1 font-display text-xl text-[#30150e]">{formatCurrency(item.value)}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
