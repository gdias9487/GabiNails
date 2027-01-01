"use client";

import { useMemo, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Copy, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { lunchDaysOf, nextRange, rangesOf, withRanges } from "@/lib/schedule-ranges";
import { cn } from "@/lib/utils";
import type { DaySchedule, StudioSettings } from "@/types";

const DAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const DAY_CHIPS = ["D", "S", "T", "Q", "Q", "S", "S"];
const DAY_OPTIONS = [7, 14, 21, 30, 45, 60];
const ADVANCE_OPTIONS = [0, 1, 2, 3, 4, 6, 12, 24, 48];
const INTERVAL_OPTIONS = [15, 30, 45, 60, 90, 120];

function moneyLabel(value: number) {
  return `R$ ${Number(value || 0).toFixed(2).replace(".", ",")}`;
}

function withCurrent(options: number[], current: number) {
  return options.includes(current) ? options : [...options, current].sort((a, b) => a - b);
}

export function ScheduleSettings({ form }: { form: UseFormReturn<StudioSettings> }) {
  const schedule = form.watch("schedule") ?? [];
  const lunch = form.watch("lunchBreak");
  const depositAmount = form.watch("depositAmount");
  const availableDaysAhead = Number(form.watch("availableDaysAhead") || 14);
  const minAdvanceHours = Number(form.watch("minAdvanceHours") || 0);
  const slotIntervalMinutes = Number(form.watch("slotIntervalMinutes") || 90);
  const lunchDays = lunchDaysOf(lunch);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyFrom, setCopyFrom] = useState(1);
  const [copyTo, setCopyTo] = useState<number[]>([]);
  const [depositText, setDepositText] = useState<string | null>(null);

  const dayChoices = useMemo(() => withCurrent(DAY_OPTIONS, availableDaysAhead), [availableDaysAhead]);
  const advanceChoices = useMemo(() => withCurrent(ADVANCE_OPTIONS, minAdvanceHours), [minAdvanceHours]);
  const intervalChoices = useMemo(() => withCurrent(INTERVAL_OPTIONS, slotIntervalMinutes), [slotIntervalMinutes]);

  function updateDay(index: number, patch: Partial<DaySchedule>) {
    const current = schedule[index];
    const ranges = patch.ranges ?? (current.ranges?.length ? current.ranges : rangesOf(current));
    const next = [...schedule];
    next[index] = {
      ...current,
      ...patch,
      ranges,
      openTime: ranges[0]?.startTime || current.openTime,
      closeTime: ranges[ranges.length - 1]?.endTime || current.closeTime,
    };
    form.setValue("schedule", next, { shouldDirty: true });
  }

  function applyCopy() {
    const source = schedule.find((day) => day.dayOfWeek === copyFrom);
    if (!source) return;
    const ranges = rangesOf(source);
    form.setValue(
      "schedule",
      schedule.map((day) =>
        copyTo.includes(day.dayOfWeek) ? withRanges({ ...day, open: source.open }, ranges) : day,
      ),
      { shouldDirty: true },
    );
    setCopyOpen(false);
  }

  function toggleLunchDay(dayOfWeek: number) {
    const next = lunchDays.includes(dayOfWeek)
      ? lunchDays.filter((day) => day !== dayOfWeek)
      : [...lunchDays, dayOfWeek].sort((a, b) => a - b);
    form.setValue("lunchBreak", { ...lunch, days: next }, { shouldDirty: true });
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.75fr)]">
      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-inset)] px-4 py-4 sm:px-5" aria-labelledby="agenda-days-title">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 id="agenda-days-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
            Horários de atendimento
          </h3>
          <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => { setCopyFrom(1); setCopyTo([]); setCopyOpen(true); }}>
            <Copy />
            Copiar horários
          </Button>
        </div>

        <ul className="divide-y divide-[var(--color-border)]">
          {schedule.map((day, index) => {
            const ranges = day.ranges?.length ? day.ranges : rangesOf(day);
            const name = DAY_NAMES[day.dayOfWeek] ?? "Dia";
            return (
              <li key={day.dayOfWeek} className="py-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="flex min-w-[9.5rem] items-center gap-3 pt-1">
                    <Switch
                      checked={day.open}
                      aria-label={`${name} ${day.open ? "aberto" : "fechado"}`}
                      onCheckedChange={(open) => updateDay(index, { open })}
                    />
                    <span className="text-sm font-medium">{name}</span>
                  </div>

                  {day.open ? (
                    <div className="min-w-0 flex-1 space-y-2">
                      {ranges.map((range, rangeIndex) => (
                        <div key={`${day.dayOfWeek}-${rangeIndex}`} className="flex flex-wrap items-center gap-2">
                          <Label className="sr-only" htmlFor={`day-${day.dayOfWeek}-start-${rangeIndex}`}>
                            Início de {name}
                          </Label>
                          <Input
                            id={`day-${day.dayOfWeek}-start-${rangeIndex}`}
                            type="time"
                            className="agenda-time h-10 w-[7.5rem]"
                            value={range.startTime}
                            onChange={(event) => {
                              const next = ranges.map((item, itemIndex) =>
                                itemIndex === rangeIndex ? { ...item, startTime: event.target.value } : item,
                              );
                              updateDay(index, { ranges: next });
                            }}
                          />
                          <span className="text-sm text-[var(--color-muted-foreground)]">até</span>
                          <Label className="sr-only" htmlFor={`day-${day.dayOfWeek}-end-${rangeIndex}`}>
                            Fim de {name}
                          </Label>
                          <Input
                            id={`day-${day.dayOfWeek}-end-${rangeIndex}`}
                            type="time"
                            className="agenda-time h-10 w-[7.5rem]"
                            value={range.endTime}
                            onChange={(event) => {
                              const next = ranges.map((item, itemIndex) =>
                                itemIndex === rangeIndex ? { ...item, endTime: event.target.value } : item,
                              );
                              updateDay(index, { ranges: next });
                            }}
                          />
                          {rangeIndex === ranges.length - 1 ? (
                            <button
                              type="button"
                              className="grid h-9 w-9 place-items-center rounded-full border border-[var(--color-primary)] text-[var(--color-primary)] disabled:opacity-40"
                              disabled={ranges.length >= 4}
                              aria-label={`Adicionar faixa em ${name}`}
                              onClick={() => {
                                const extra = nextRange(ranges);
                                if (!extra) return;
                                updateDay(index, { ranges: [...ranges, extra] });
                              }}
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          ) : null}
                          {ranges.length > 1 ? (
                            <button
                              type="button"
                              className="grid h-9 w-9 place-items-center rounded-full text-[var(--color-muted-foreground)]"
                              aria-label={`Remover faixa ${rangeIndex + 1} de ${name}`}
                              onClick={() => updateDay(index, { ranges: ranges.filter((_, itemIndex) => itemIndex !== rangeIndex) })}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="pt-1.5 text-sm text-[var(--color-muted-foreground)]">Fechado</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <aside className="grid gap-4" aria-label="Regras da agenda">
        <section className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-inset)] px-4 py-4 sm:px-5">
          <h3 className="font-display text-xl font-medium text-[var(--color-primary)]">Regras de agendamento</h3>
          <div className="space-y-1.5">
            <Label htmlFor="depositAmount">Sinal</Label>
            <Input
              id="depositAmount"
              inputMode="decimal"
              value={depositText ?? moneyLabel(depositAmount)}
              onChange={(event) => setDepositText(event.target.value)}
              onBlur={() => {
                const parsed = Number(String(depositText ?? depositAmount).replace(/[^\d,.-]/g, "").replace(",", "."));
                const amount = Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : Number(depositAmount) || 0;
                form.setValue("depositAmount", amount, { shouldDirty: true });
                setDepositText(null);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="availableDaysAhead">Agenda aberta por</Label>
            <Select
              value={String(availableDaysAhead)}
              onValueChange={(value) => form.setValue("availableDaysAhead", Number(value), { shouldDirty: true })}
            >
              <SelectTrigger id="availableDaysAhead">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {dayChoices.map((days) => (
                  <SelectItem key={days} value={String(days)}>
                    {days} dias
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="minAdvanceHours">Antecedência mínima</Label>
            <Select
              value={String(minAdvanceHours)}
              onValueChange={(value) => form.setValue("minAdvanceHours", Number(value), { shouldDirty: true })}
            >
              <SelectTrigger id="minAdvanceHours">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {advanceChoices.map((hours) => (
                  <SelectItem key={hours} value={String(hours)}>
                    {hours === 1 ? "1 hora" : `${hours} horas`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slotIntervalMinutes">Intervalo entre inícios</Label>
            <Select
              value={String(slotIntervalMinutes)}
              onValueChange={(value) => form.setValue("slotIntervalMinutes", Number(value), { shouldDirty: true })}
            >
              <SelectTrigger id="slotIntervalMinutes">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {intervalChoices.map((minutes) => (
                  <SelectItem key={minutes} value={String(minutes)}>
                    {minutes} min
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-inset)] px-4 py-4 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-xl font-medium text-[var(--color-primary)]">Intervalo de almoço</h3>
            <Switch
              id="lunchEnabled"
              checked={Boolean(lunch?.enabled)}
              aria-label="Intervalo de almoço"
              onCheckedChange={(enabled) => form.setValue("lunchBreak", { ...lunch, enabled, days: lunchDays }, { shouldDirty: true })}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Label className="sr-only" htmlFor="lunchStart">Início do almoço</Label>
            <Input
              id="lunchStart"
              type="time"
              className="agenda-time h-10 w-[7.5rem]"
              value={lunch?.startTime ?? "12:00"}
              disabled={!lunch?.enabled}
              onChange={(event) => form.setValue("lunchBreak", { ...lunch, startTime: event.target.value, days: lunchDays }, { shouldDirty: true })}
            />
            <span className="text-sm text-[var(--color-muted-foreground)]">até</span>
            <Label className="sr-only" htmlFor="lunchEnd">Fim do almoço</Label>
            <Input
              id="lunchEnd"
              type="time"
              className="agenda-time h-10 w-[7.5rem]"
              value={lunch?.endTime ?? "13:00"}
              disabled={!lunch?.enabled}
              onChange={(event) => form.setValue("lunchBreak", { ...lunch, endTime: event.target.value, days: lunchDays }, { shouldDirty: true })}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Aplicar em</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Dias com intervalo de almoço">
              {DAY_CHIPS.map((chip, dayOfWeek) => {
                const active = lunchDays.includes(dayOfWeek);
                return (
                  <button
                    key={`${chip}-${dayOfWeek}`}
                    type="button"
                    disabled={!lunch?.enabled}
                    aria-pressed={active}
                    aria-label={`${DAY_NAMES[dayOfWeek]} ${active ? "com almoço" : "sem almoço"}`}
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-lg text-sm font-medium",
                      active
                        ? "bg-[var(--color-primary)] text-[var(--color-primary-foreground)]"
                        : "border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]",
                    )}
                    onClick={() => toggleLunchDay(dayOfWeek)}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </aside>

      <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copiar horários</DialogTitle>
            <DialogDescription>Escolha o dia de origem e os dias que recebem essas faixas.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="copyFrom">Copiar de</Label>
              <Select value={String(copyFrom)} onValueChange={(value) => setCopyFrom(Number(value))}>
                <SelectTrigger id="copyFrom">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DAY_NAMES.map((name, dayOfWeek) => (
                    <SelectItem key={name} value={String(dayOfWeek)}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              {DAY_NAMES.map((name, dayOfWeek) =>
                dayOfWeek === copyFrom ? null : (
                  <label key={name} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={copyTo.includes(dayOfWeek)}
                      onCheckedChange={(checked) =>
                        setCopyTo((current) =>
                          checked ? [...current, dayOfWeek] : current.filter((item) => item !== dayOfWeek),
                        )
                      }
                    />
                    {name}
                  </label>
                ),
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCopyOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={copyTo.length === 0} onClick={applyCopy}>
              Copiar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
