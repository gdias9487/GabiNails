import type { DaySchedule } from "@/types";

export type DayRange = {
  startTime: string;
  endTime: string;
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DEFAULT_CLOSED_BOOKINGS_MESSAGE = "As reservas estão fechadas no momento.";
export const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

export function parseLunchDays(value: string | null | undefined): number[] {
  if (!value) return [...ALL_WEEKDAYS];
  const days = value
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return [...new Set(days)].sort((a, b) => a - b);
}

export function formatLunchDays(days: number[] | undefined) {
  const clean = (days ?? ALL_WEEKDAYS).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return [...new Set(clean)].sort((a, b) => a - b).join(",");
}

export function lunchDaysOf(lunch?: { days?: number[] } | null) {
  return lunch?.days ? parseLunchDays(formatLunchDays(lunch.days)) : [...ALL_WEEKDAYS];
}

export function lunchAppliesOn(lunch: { enabled: boolean; days?: number[] } | null | undefined, weekday: number) {
  return Boolean(lunch?.enabled) && lunchDaysOf(lunch).includes(weekday);
}

export function isClock(value: string) {
  return TIME.test(value);
}

export function rangesOf(day: Pick<DaySchedule, "openTime" | "closeTime" | "ranges">): DayRange[] {
  const source = day.ranges?.length ? day.ranges : [{ startTime: day.openTime, endTime: day.closeTime }];
  const clean = source
    .filter((range) => isClock(range.startTime) && isClock(range.endTime) && range.endTime > range.startTime)
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime));
  if (clean.length > 0) return clean;
  return [{ startTime: day.openTime || "09:00", endTime: day.closeTime || "18:00" }];
}

export function withRanges(day: DaySchedule, ranges: DayRange[]): DaySchedule {
  const next = rangesOf({ ...day, ranges });
  return {
    ...day,
    openTime: next[0].startTime,
    closeTime: next[next.length - 1].endTime,
    ranges: next,
  };
}

export function normalizeSchedule(schedule: DaySchedule[]): DaySchedule[] {
  return schedule.map((day) => withRanges(day, rangesOf(day)));
}

export function scheduleProblem(schedule: DaySchedule[]): string | null {
  for (const day of schedule) {
    const ranges = day.ranges?.length ? day.ranges : [{ startTime: day.openTime, endTime: day.closeTime }];
    for (const range of ranges) {
      if (!isClock(range.startTime) || !isClock(range.endTime) || range.endTime <= range.startTime) {
        return "Cada faixa precisa terminar depois do início.";
      }
    }
    const ordered = [...ranges].sort((a, b) => a.startTime.localeCompare(b.startTime));
    for (let index = 1; index < ordered.length; index += 1) {
      if (ordered[index].startTime < ordered[index - 1].endTime) {
        return "As faixas do mesmo dia não podem se cruzar.";
      }
    }
  }
  return null;
}

export function attachScheduleRanges<T extends { dayOfWeek: number; open: boolean; openTime: string; closeTime: string }>(
  days: T[],
  ranges: Array<{ dayOfWeek: number; startTime: string; endTime: string; sortOrder: number }>,
): Array<T & { ranges: DayRange[] }> {
  return days.map((day) => {
    const own = ranges
      .filter((range) => range.dayOfWeek === day.dayOfWeek)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime))
      .map((range) => ({ startTime: range.startTime, endTime: range.endTime }));
    const normalized = withRanges(
      { dayOfWeek: day.dayOfWeek, open: day.open, openTime: day.openTime, closeTime: day.closeTime, ranges: own },
      own,
    );
    return { ...day, openTime: normalized.openTime, closeTime: normalized.closeTime, ranges: normalized.ranges ?? [] };
  });
}

export function nextRange(ranges: DayRange[]): DayRange | null {
  const last = ranges[ranges.length - 1];
  if (!last || !isClock(last.endTime)) return { startTime: "14:00", endTime: "18:00" };
  const [hour, minute] = last.endTime.split(":").map(Number);
  const startMinutes = hour * 60 + minute;
  if (startMinutes >= 22 * 60) return null;
  const endMinutes = Math.min(startMinutes + 120, 23 * 60 + 30);
  const clock = (value: number) =>
    `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  return { startTime: clock(startMinutes), endTime: clock(endMinutes) };
}
