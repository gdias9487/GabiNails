import {
  addDays,
  addMinutes,
  isBefore,
  setHours,
  setMinutes,
  setSeconds,
  setMilliseconds,
  startOfDay,
} from "date-fns";
import type {
  Appointment,
  AppointmentStatus,
  BlockedPeriod,
  DaySchedule,
  LunchBreak,
  TimeSlot,
} from "@/types";
import { blockOccursOn } from "@/lib/recurrence";
import { lunchAppliesOn, rangesOf } from "@/lib/schedule-ranges";
import { minutesToTime, overlaps, parseTimeToMinutes } from "@/lib/utils";

export const OCCUPYING_STATUSES: AppointmentStatus[] = [
  "pending_payment",
  "confirmed",
  "completed",
];

export interface BusyInterval {
  start: Date;
  end: Date;
}

export interface AvailabilityParams {
  date: Date;
  durationMinutes: number;
  schedule: DaySchedule[];
  lunchBreak: LunchBreak;
  blockedPeriods: BlockedPeriod[];
  appointments: Appointment[];
  slotIntervalMinutes: number;
  minAdvanceHours?: number;
  now?: Date;
  excludeAppointmentId?: string;
}

function clock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function setTimeOnDate(date: Date, time: string): Date {
  const mins = parseTimeToMinutes(time);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return setMilliseconds(setSeconds(setMinutes(setHours(startOfDay(date), h), m), 0), 0);
}

export function getDaySchedule(
  date: Date,
  schedule: DaySchedule[]
): DaySchedule | undefined {
  return schedule.find((s) => s.dayOfWeek === date.getDay());
}

export function isDayOpen(date: Date, schedule: DaySchedule[]): boolean {
  const day = getDaySchedule(date, schedule);
  return Boolean(day?.open);
}

export function appointmentOccupiesSlot(status: AppointmentStatus): boolean {
  return OCCUPYING_STATUSES.includes(status);
}

export function buildBusyIntervals(params: {
  date: Date;
  appointments: Appointment[];
  blockedPeriods: BlockedPeriod[];
  lunchBreak: LunchBreak;
  excludeAppointmentId?: string;
}): BusyInterval[] {
  const {
    date,
    appointments,
    blockedPeriods,
    lunchBreak,
    excludeAppointmentId,
  } = params;
  const dayStart = startOfDay(date);
  const dayEnd = addDays(dayStart, 1);
  const intervals: BusyInterval[] = [];

  for (const apt of appointments) {
    if (excludeAppointmentId && apt.id === excludeAppointmentId) continue;
    if (!appointmentOccupiesSlot(apt.status)) continue;
    const start = new Date(apt.startAt);
    const end = new Date(apt.endAt);
    if (overlaps(start, end, dayStart, dayEnd)) {
      intervals.push({ start, end });
    }
  }

  for (const block of blockedPeriods) {
    if (block.recurrence) {
      if (!blockOccursOn(block, date)) continue;
      if (block.allDay) {
        intervals.push({ start: dayStart, end: dayEnd });
        continue;
      }
      const start = new Date(block.startAt);
      const end = new Date(block.endAt);
      intervals.push({
        start: setTimeOnDate(date, clock(start)),
        end: setTimeOnDate(date, clock(end)),
      });
      continue;
    }
    const start = new Date(block.startAt);
    const end = new Date(block.endAt);
    if (overlaps(start, end, dayStart, dayEnd)) {
      intervals.push({ start, end });
    }
  }

  if (lunchAppliesOn(lunchBreak, date.getDay())) {
    intervals.push({
      start: setTimeOnDate(date, lunchBreak.startTime),
      end: setTimeOnDate(date, lunchBreak.endTime),
    });
  }

  return intervals;
}

export function hasConflict(
  start: Date,
  end: Date,
  busy: BusyInterval[]
): boolean {
  return busy.some((b) => overlaps(start, end, b.start, b.end));
}

/**
 * Returns only valid start times for a service on a given date.
 * A slot is valid when the service fits before closing and does not overlap
 * busy intervals (including lunch).
 */
export function getAvailableSlots(params: AvailabilityParams): TimeSlot[] {
  const {
    date,
    durationMinutes,
    schedule,
    lunchBreak,
    blockedPeriods,
    appointments,
    slotIntervalMinutes,
    minAdvanceHours = 0,
    now = new Date(),
    excludeAppointmentId,
  } = params;

  const day = getDaySchedule(date, schedule);
  if (!day || !day.open) return [];

  const busy = buildBusyIntervals({
    date,
    appointments,
    blockedPeriods,
    lunchBreak,
    excludeAppointmentId,
  });

  const slots: TimeSlot[] = [];
  const earliest = addMinutes(now, minAdvanceHours * 60);
  const seen = new Set<number>();

  for (const range of rangesOf(day)) {
    const openAt = setTimeOnDate(date, range.startTime);
    const closeAt = setTimeOnDate(date, range.endTime);
    let cursor = openAt;

    while (true) {
      const end = addMinutes(cursor, durationMinutes);
      if (end > closeAt) break;

      const isPast = isBefore(cursor, earliest);
      const conflicts = hasConflict(cursor, end, busy);

      if (!isPast && !conflicts && !seen.has(cursor.getTime())) {
        seen.add(cursor.getTime());
        slots.push({
          start: new Date(cursor),
          end: new Date(end),
          label: minutesToTime(cursor.getHours() * 60 + cursor.getMinutes()),
        });
      }

      cursor = addMinutes(cursor, slotIntervalMinutes);
      if (cursor >= closeAt) break;
    }
  }

  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function canBookAt(params: AvailabilityParams & { startAt: Date }): boolean {
  const slots = getAvailableSlots(params);
  return slots.some((s) => s.start.getTime() === params.startAt.getTime());
}

export function getBookingDates(
  from: Date,
  daysAhead: number,
  schedule: DaySchedule[]
): Date[] {
  const dates: Date[] = [];
  for (let i = 0; i < daysAhead; i++) {
    const d = startOfDay(addDays(from, i));
    if (isDayOpen(d, schedule)) {
      dates.push(d);
    } else {
      dates.push(d); // still show closed days in UI as disabled
    }
  }
  return dates;
}
