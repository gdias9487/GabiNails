import { blockOccursOn } from "@/lib/recurrence";
import { lunchAppliesOn, rangesOf } from "@/lib/schedule-ranges";
import {
  addDateKey,
  clockFromMinutes,
  endOfMonthKey,
  parseClock,
  recifeDateKey,
  recifeMinutes,
  startOfMonthKey,
  startOfWeekKey,
} from "@/lib/studio-time";
import type { Appointment, AppData, BlockedPeriod, DaySchedule } from "@/types";

export type DashboardPeriod = "hoje" | "semana" | "mes";
export type AgendaView = "lista" | "dia" | "semana";

export function periodBounds(period: DashboardPeriod, today: string) {
  if (period === "hoje") return { start: today, end: today };
  if (period === "semana") {
    const start = startOfWeekKey(today);
    return { start, end: addDateKey(start, 6) };
  }
  return { start: startOfMonthKey(today), end: endOfMonthKey(today) };
}

export function inDateRange(iso: string, start: string, end: string) {
  const key = recifeDateKey(iso);
  return key >= start && key <= end;
}

export function appointmentsOnDay(appointments: Appointment[], dateKey: string) {
  return appointments
    .filter((appointment) => recifeDateKey(appointment.startAt) === dateKey)
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
}

export function daySchedule(schedule: DaySchedule[], dateKey: string) {
  return schedule.find((day) => day.dayOfWeek === new Date(`${dateKey}T12:00:00-03:00`).getUTCDay());
}

export function dayRanges(schedule: DaySchedule[], dateKey: string) {
  const day = daySchedule(schedule, dateKey);
  if (!day?.open) return [];
  return rangesOf(day).map((range) => ({
    start: parseClock(range.startTime),
    end: parseClock(range.endTime),
  }));
}

export function dayBounds(schedule: DaySchedule[], dateKey: string) {
  const ranges = dayRanges(schedule, dateKey);
  if (ranges.length === 0) return { start: 8 * 60, end: 19 * 60, open: false };
  return {
    start: Math.min(...ranges.map((range) => range.start)),
    end: Math.max(...ranges.map((range) => range.end)),
    open: true,
  };
}

export function minuteInRanges(minute: number, ranges: { start: number; end: number }[]) {
  return ranges.some((range) => minute >= range.start && minute < range.end);
}

export function upcomingBlockNotices(data: AppData, todayKey: string, limit = 4) {
  const notices: { key: string; reason: string; when: string; active: boolean }[] = [];
  for (let offset = 0; offset < 28 && notices.length < 12; offset++) {
    const dateKey = addDateKey(todayKey, offset);
    for (const block of blocksOnDay(data, dateKey).filter((item) => item.kind === "block")) {
      notices.push({
        key: block.key,
        reason: block.reason,
        when: `${dateKey.split("-").reverse().join("/")} · ${
          block.allDay ? "Dia inteiro" : `${clockFromMinutes(block.start)}–${clockFromMinutes(block.end)}`
        }`,
        active: offset === 0,
      });
      if (notices.length >= 12) break;
    }
  }
  const collapsed: typeof notices = [];
  for (const notice of notices) {
    const previous = collapsed[collapsed.length - 1];
    if (
      previous &&
      previous.reason === notice.reason &&
      previous.when.includes("Dia inteiro") &&
      notice.when.includes("Dia inteiro")
    ) {
      const start = previous.when.split(" a ")[0].split(" · ")[0];
      const end = notice.when.split(" · ")[0];
      previous.when = `${start} a ${end} · Dia inteiro`;
      continue;
    }
    collapsed.push({ ...notice });
  }
  return collapsed.slice(0, limit);
}

export type DayBlock = {
  key: string;
  reason: string;
  start: number;
  end: number;
  allDay: boolean;
  kind: "block" | "lunch";
};

export function blocksOnDay(data: AppData, dateKey: string): DayBlock[] {
  const day = new Date(`${dateKey}T12:00:00-03:00`);
  const items: DayBlock[] = [];
  for (const block of data.blockedPeriods) {
    if (block.recurrence) {
      if (!blockOccursOn(block, day)) continue;
      items.push(blockSlice(block, dateKey, `${block.id}-${dateKey}`));
      continue;
    }
    const startKey = recifeDateKey(block.startAt);
    const endKey = recifeDateKey(block.endAt);
    if (dateKey < startKey || dateKey > endKey) continue;
    if (block.allDay || startKey !== endKey) {
      items.push({
        key: `${block.id}-${dateKey}`,
        reason: block.reason,
        start: 0,
        end: 24 * 60,
        allDay: true,
        kind: "block",
      });
      continue;
    }
    items.push(blockSlice(block, dateKey, block.id));
  }
  const closed = dayRanges(data.settings.schedule, dateKey).length === 0;
  const allDayBlocked = items.some((item) => item.kind === "block" && item.allDay);
  if (
    !closed &&
    !allDayBlocked &&
    data.settings.lunchBreak?.enabled &&
    lunchAppliesOn(data.settings.lunchBreak, day.getUTCDay())
  ) {
    items.push({
      key: `lunch-${dateKey}`,
      reason: "Almoço",
      start: parseClock(data.settings.lunchBreak.startTime),
      end: parseClock(data.settings.lunchBreak.endTime),
      allDay: false,
      kind: "lunch",
    });
  }
  return items.sort((a, b) => a.start - b.start);
}

function blockSlice(block: BlockedPeriod, dateKey: string, key: string): DayBlock {
  if (block.allDay) {
    return { key, reason: block.reason, start: 0, end: 24 * 60, allDay: true, kind: "block" };
  }
  return {
    key,
    reason: block.reason,
    start: recifeDateKey(block.startAt) === dateKey ? recifeMinutes(block.startAt) : 0,
    end: recifeDateKey(block.endAt) === dateKey ? recifeMinutes(block.endAt) : 24 * 60,
    allDay: false,
    kind: "block",
  };
}

export function receivedDeposit(appointment: Appointment) {
  if (!["confirmed", "completed", "cancelled", "no_show"].includes(appointment.status)) return 0;
  return Math.max(0, appointment.depositAmount || 0);
}

export function expectedRevenue(appointment: Appointment) {
  return ["pending_payment", "confirmed", "completed"].includes(appointment.status) ? appointment.totalPrice : 0;
}
