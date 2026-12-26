import { addDays, endOfWeek, format, startOfDay, startOfWeek } from "date-fns";
import { blockOccursOn, recurrenceSummary } from "@/lib/recurrence";
import { overlaps } from "@/lib/utils";
import type { BlockedPeriod } from "@/types";

export type AgendaRange = "hoje" | "amanha" | "semana" | "todos";

export type AgendaBlockRow = {
  key: string;
  when: string;
  reason: string;
};

export function agendaBlockRows(
  blocks: BlockedPeriod[],
  range: AgendaRange,
  today = startOfDay(new Date()),
): AgendaBlockRow[] {
  const ordered = [...blocks].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  if (range === "todos") {
    return ordered.map((block) => ({
      key: block.id,
      when: blockSpan(block),
      reason: block.reason,
    }));
  }

  const days = daysInRange(range, today);
  const windowStart = days[0];
  const windowEnd = addDays(days[days.length - 1], 1);
  const rows: AgendaBlockRow[] = [];
  for (const block of ordered) {
    if (block.recurrence) {
      for (const day of days) {
        if (!blockOccursOn(block, day)) continue;
        rows.push({
          key: `${block.id}-${format(day, "yyyy-MM-dd")}`,
          when: `${format(day, "dd/MM")} · ${block.allDay ? "Dia inteiro" : clock(block)}`,
          reason: block.reason,
        });
      }
      continue;
    }
    const start = new Date(block.startAt);
    const end = new Date(block.endAt);
    if (!overlaps(start, end, windowStart, windowEnd)) continue;
    rows.push({ key: block.id, when: blockSpan(block), reason: block.reason });
  }
  return rows;
}

function daysInRange(range: Exclude<AgendaRange, "todos">, today: Date): Date[] {
  if (range === "hoje") return [startOfDay(today)];
  if (range === "amanha") return [startOfDay(addDays(today, 1))];
  const start = startOfWeek(today, { weekStartsOn: 1 });
  const end = endOfWeek(today, { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) days.push(startOfDay(cursor));
  return days;
}

function clock(block: BlockedPeriod): string {
  return `${format(new Date(block.startAt), "HH:mm")}–${format(new Date(block.endAt), "HH:mm")}`;
}

function blockSpan(block: BlockedPeriod): string {
  const summary = recurrenceSummary(block);
  const base = block.allDay ? allDaySpan(block) : `${format(new Date(block.startAt), "dd/MM HH:mm")}–${format(new Date(block.endAt), "dd/MM HH:mm")}`;
  return summary ? `${base} · ${summary}` : base;
}

function allDaySpan(block: BlockedPeriod): string {
  const start = format(new Date(block.startAt), "dd/MM");
  const last = new Date(block.endAt);
  last.setDate(last.getDate() - 1);
  const end = format(last, "dd/MM");
  if (start === end) return `${start} · Dia inteiro`;
  return `${start} → ${end} · Dia inteiro`;
}
