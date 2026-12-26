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

export const PUBLIC_SLOTS = ["09:00", "10:30", "13:00", "14:30", "16:00"] as const;

export function bookingDurationMinutes(serviceId: string | string[] | null | undefined) {
  const ids = (Array.isArray(serviceId) ? serviceId : serviceId ? [serviceId] : []).filter(Boolean);
  if (ids.length === 0) return 90;
  return ids.reduce((sum, id) => sum + (DURATION_MINUTES[id] ?? 90), 0);
}

export function isPublicSlot(time: string) {
  return (PUBLIC_SLOTS as readonly string[]).includes(time);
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
