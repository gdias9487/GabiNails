import { lunchAppliesOn, rangesOf, type DayRange } from "@/lib/schedule-ranges";
import type { BlockedPeriod, BlockFrequency } from "@/types";

const DURATION_MINUTES: Record<string, number> = {
  aplicacao: 150,
  banho: 90,
  esmaltacao: 60,
  "manutencao-gel": 120,
  "manutencao-banho": 90,
  art: 120,
  "art-complex": 150,
};

export const PUBLIC_SERVICE_TITLES: Record<string, string> = {
  aplicacao: "Aplicação em gel",
  banho: "Banho de gel",
  esmaltacao: "Esmaltação em gel",
  "manutencao-gel": "Manutenção gel",
  "manutencao-banho": "Manutenção banho",
  art: "Nail art",
  "art-complex": "Nail art complexa",
};

export function bookingDurationMinutes(serviceId: string | string[] | null | undefined) {
  const ids = (Array.isArray(serviceId) ? serviceId : serviceId ? [serviceId] : []).filter(Boolean);
  if (ids.length === 0) return 90;
  return ids.reduce((sum, id) => sum + (DURATION_MINUTES[id] ?? 90), 0);
}

export function isPublicSlot(time: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

const OCCUPYING_APPOINTMENTS = new Set(["pending_payment", "confirmed", "completed"]);

export function appointmentHoldsTime(status: string) {
  return OCCUPYING_APPOINTMENTS.has(status);
}

export type PublicBusy = { startAt: string; endAt: string };

export type PublicDayHours = {
  open: boolean;
  openTime: string;
  closeTime: string;
  ranges?: DayRange[];
  lunch?: { enabled: boolean; startTime: string; endTime: string; days?: number[] } | null;
};

export function publicHoursFor(
  date: string,
  schedule: Array<{ dayOfWeek: number; open: boolean; openTime: string; closeTime: string; ranges?: DayRange[] }>,
  lunch?: PublicDayHours["lunch"],
): PublicDayHours {
  const weekday = new Date(`${date}T12:00:00-03:00`).getUTCDay();
  const dayLunch = lunch ? { ...lunch, enabled: lunchAppliesOn(lunch, weekday) } : lunch;
  const day = schedule.find((item) => item.dayOfWeek === weekday);
  if (day) {
    const ranges = rangesOf(day);
    return { open: day.open, openTime: ranges[0].startTime, closeTime: ranges[ranges.length - 1].endTime, ranges, lunch: dayLunch };
  }
  if (weekday === 0) return { open: false, openTime: "09:00", closeTime: "18:00", lunch: dayLunch };
  if (weekday === 6) return { open: true, openTime: "09:00", closeTime: "14:00", lunch: dayLunch };
  return { open: true, openTime: "09:00", closeTime: "18:00", lunch: dayLunch };
}

/**
 * Faixas da prestadora: cada intervalo do dia, da abertura ao fechamento.
 * Os inícios seguem o passo curto e também o fim de cada atendimento, bloqueio ou almoço.
 * O serviço precisa caber inteiro dentro da mesma faixa.
 */
export function publicDaySlots(input: {
  date: string;
  durationMinutes: number;
  slotIntervalMinutes: number;
  hours: PublicDayHours;
  blocks: BlockedPeriod[];
  busy: PublicBusy[];
}): string[] {
  if (!input.hours.open || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return [];
  const duration = Math.max(0, input.durationMinutes) * 60_000;
  if (duration <= 0) return [];
  const ranges = rangesOf(input.hours)
    .map((range) => ({ start: recifeStamp(input.date, range.startTime), end: recifeStamp(input.date, range.endTime) }))
    .filter((range) => Number.isFinite(range.start) && Number.isFinite(range.end) && range.end > range.start);
  if (ranges.length === 0) return [];

  const stepMinutes = Math.floor(input.slotIntervalMinutes);
  const step = (stepMinutes > 0 ? stepMinutes : 30) * 60_000;
  const weekday = recifeWeekday(input.date);
  const lunch = input.hours.lunch && lunchAppliesOn(input.hours.lunch, weekday) ? input.hours.lunch : null;
  const busy = mergeIntervals([
    ...input.blocks.flatMap((block) => blockIntervals(block, input.date)),
    ...input.busy.map((item) => ({ start: new Date(item.startAt).getTime(), end: new Date(item.endAt).getTime() })),
    ...(lunch?.enabled
      ? [{ start: recifeStamp(input.date, lunch.startTime), end: recifeStamp(input.date, lunch.endTime) }]
      : []),
  ]);

  const candidates = new Set<number>();
  const freed = [
    ...input.blocks.flatMap((block) => blockIntervals(block, input.date)),
    ...input.busy.map((item) => ({ start: new Date(item.startAt).getTime(), end: new Date(item.endAt).getTime() })),
    ...(lunch?.enabled ? [{ start: recifeStamp(input.date, lunch.startTime), end: recifeStamp(input.date, lunch.endTime) }] : []),
  ];
  for (const range of ranges) {
    for (let start = range.start; start + duration <= range.end; start += step) candidates.add(start);
    for (const item of freed) {
      if (item.end >= range.start && item.end + duration <= range.end) candidates.add(item.end);
    }
  }

  return [...candidates]
    .filter((start) => ranges.some((range) => start >= range.start && start + duration <= range.end))
    .filter((start) => !busy.some((item) => start < item.end && start + duration > item.start))
    .sort((a, b) => a - b)
    .map((start) => recifeClock(new Date(start).toISOString()));
}

function recifeStamp(date: string, time: string) {
  if (!/^\d{2}:\d{2}$/.test(time)) return Number.NaN;
  return new Date(`${date}T${time}:00-03:00`).getTime();
}

function mergeIntervals(intervals: Array<{ start: number; end: number }>) {
  const sorted = intervals
    .filter((item) => Number.isFinite(item.start) && Number.isFinite(item.end) && item.end > item.start)
    .sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [];
  for (const item of sorted) {
    const last = merged[merged.length - 1];
    if (!last || item.start > last.end) merged.push({ start: item.start, end: item.end });
    else last.end = Math.max(last.end, item.end);
  }
  return merged;
}

export function recifeDateTime(date: string, time: string) {
  return `${date}T${time}:00-03:00`;
}

export function addMinutesRecife(startAt: string, minutes: number) {
  const end = new Date(new Date(startAt).getTime() + minutes * 60_000);
  const shifted = new Date(end.getTime() - 3 * 60 * 60 * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:00-03:00`;
}

export function depositCalendarEvent(input: {
  name: string;
  serviceLabel: string;
  levelLabel: string;
  lines: string[];
  note: string;
  phone: string;
  email: string;
  total: number;
  deposit: number;
  startAt: string;
  endAt: string;
}) {
  const service = [input.serviceLabel.trim(), input.levelLabel.trim()].filter(Boolean).join(" · ");
  return {
    summary: `${input.name.trim()} · ${service || "Atendimento"}`,
    description: [
      `Sinal confirmado: R$ ${input.deposit}`,
      service ? `Serviço: ${service}` : "",
      ...input.lines.map((line) => line.trim()).filter(Boolean),
      `Total do serviço: R$ ${input.total}`,
      `Restante no dia: R$ ${Math.max(0, input.total - input.deposit)}`,
      `WhatsApp: ${input.phone.trim()}`,
      input.email.trim() ? `E-mail: ${input.email.trim()}` : "",
      input.note.trim() ? `Observação: ${input.note.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    startAt: input.startAt,
    endAt: input.endAt,
  };
}

const DAY_MS = 86_400_000;

function recifeDateKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Recife",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function recifeClock(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Recife",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const hour = read("hour") === "24" ? "00" : read("hour");
  return `${hour}:${read("minute")}`;
}

function recifeWeekday(date: string): number {
  return new Date(`${date}T12:00:00-03:00`).getUTCDay();
}

function recurrenceHits(block: BlockedPeriod, date: string): boolean {
  const recurrence = block.recurrence;
  if (!recurrence) return false;
  const startKey = recifeDateKey(block.startAt);
  if (date < startKey) return false;
  if (recurrence.until && date > recurrence.until) return false;
  if (recurrence.frequency === "daily") return true;
  const weekday = recifeWeekday(date);
  if (recurrence.frequency === "weekdays") return weekday >= 1 && weekday <= 5;
  return weekday === recifeWeekday(startKey);
}

function blockIntervals(block: BlockedPeriod, date: string): Array<{ start: number; end: number }> {
  if (block.recurrence) {
    if (!recurrenceHits(block, date)) return [];
    if (block.allDay) {
      const start = new Date(`${date}T00:00:00-03:00`).getTime();
      return [{ start, end: start + DAY_MS }];
    }
    const start = new Date(`${date}T${recifeClock(block.startAt)}:00-03:00`).getTime();
    let end = new Date(`${date}T${recifeClock(block.endAt)}:00-03:00`).getTime();
    if (end <= start) end += DAY_MS;
    return [{ start, end }];
  }
  return [{ start: new Date(block.startAt).getTime(), end: new Date(block.endAt).getTime() }];
}

/** True when this public slot in Recife overlaps a blocked period, including repeats. */
export function publicSlotBlocked(
  date: string,
  time: string,
  durationMinutes: number,
  blocks: BlockedPeriod[],
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return false;
  const start = new Date(`${date}T${time}:00-03:00`).getTime();
  if (Number.isNaN(start)) return false;
  const end = start + Math.max(0, durationMinutes) * 60_000;
  return blocks.some((block) =>
    blockIntervals(block, date).some((interval) => start < interval.end && end > interval.start),
  );
}

export function isBlockFrequency(value: string | null | undefined): value is BlockFrequency {
  return value === "daily" || value === "weekly" || value === "weekdays";
}
