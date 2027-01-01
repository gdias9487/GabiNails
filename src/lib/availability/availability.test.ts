import { describe, expect, it } from "vitest";
import {
  addDays,
  addMinutes,
  setHours,
  setMinutes,
  setSeconds,
  setMilliseconds,
  startOfDay,
} from "date-fns";
import { getAvailableSlots, hasConflict, buildBusyIntervals } from "@/lib/availability";
import { overlaps } from "@/lib/utils";
import type { Appointment, BlockedPeriod, DaySchedule, LunchBreak } from "@/types";

function atDay(base: Date, hours: number, minutes = 0): Date {
  return setMilliseconds(
    setSeconds(setMinutes(setHours(startOfDay(base), hours), minutes), 0),
    0
  );
}

const weekdaySchedule: DaySchedule[] = [
  { dayOfWeek: 0, open: false, openTime: "09:00", closeTime: "18:00" },
  { dayOfWeek: 1, open: true, openTime: "09:00", closeTime: "18:00" },
  { dayOfWeek: 2, open: true, openTime: "09:00", closeTime: "18:00" },
  { dayOfWeek: 3, open: true, openTime: "09:00", closeTime: "18:00" },
  { dayOfWeek: 4, open: true, openTime: "09:00", closeTime: "18:00" },
  { dayOfWeek: 5, open: true, openTime: "09:00", closeTime: "18:00" },
  { dayOfWeek: 6, open: true, openTime: "09:00", closeTime: "14:00" },
];

const lunch: LunchBreak = {
  enabled: true,
  startTime: "12:00",
  endTime: "13:00",
};

function makeMonday(): Date {
  // Fixed Monday for deterministic tests
  return startOfDay(new Date("2026-08-03T12:00:00")); // Monday
}

function apt(
  start: Date,
  end: Date,
  status: Appointment["status"] = "confirmed"
): Appointment {
  return {
    id: `apt_${start.toISOString()}`,
    code: "BN-TEST",
    customerId: "cus_1",
    serviceId: "svc_1",
    optionIds: [],
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    status,
    totalPrice: 80,
    depositAmount: 40,
    createdAt: start.toISOString(),
    updatedAt: start.toISOString(),
    history: [],
  };
}

describe("overlaps", () => {
  const mon = makeMonday();

  it("1. atendimento sem conflito", () => {
    const existingStart = atDay(mon, 10);
    const existingEnd = atDay(mon, 11, 30);
    const newStart = atDay(mon, 14);
    const newEnd = atDay(mon, 15);
    expect(overlaps(newStart, newEnd, existingStart, existingEnd)).toBe(false);
  });

  it("2. atendimento iniciando dentro de outro", () => {
    const existingStart = atDay(mon, 10);
    const existingEnd = atDay(mon, 12);
    const newStart = atDay(mon, 11);
    const newEnd = atDay(mon, 13);
    expect(overlaps(newStart, newEnd, existingStart, existingEnd)).toBe(true);
  });

  it("3. atendimento terminando dentro de outro", () => {
    const existingStart = atDay(mon, 10);
    const existingEnd = atDay(mon, 12);
    const newStart = atDay(mon, 9);
    const newEnd = atDay(mon, 11);
    expect(overlaps(newStart, newEnd, existingStart, existingEnd)).toBe(true);
  });

  it("4. atendimento englobando outro", () => {
    const existingStart = atDay(mon, 10);
    const existingEnd = atDay(mon, 11);
    const newStart = atDay(mon, 9);
    const newEnd = atDay(mon, 12);
    expect(overlaps(newStart, newEnd, existingStart, existingEnd)).toBe(true);
  });

  it("5. atendimento exatamente após outro", () => {
    const existingStart = atDay(mon, 10);
    const existingEnd = atDay(mon, 11);
    const newStart = atDay(mon, 11);
    const newEnd = atDay(mon, 12);
    expect(overlaps(newStart, newEnd, existingStart, existingEnd)).toBe(false);
  });
});

describe("getAvailableSlots", () => {
  const mon = makeMonday();
  const now = atDay(mon, 8);

  it("6. atendimento que ultrapassa o fechamento não aparece", () => {
    const slots = getAvailableSlots({
      date: mon,
      durationMinutes: 150,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: [],
      appointments: [],
      slotIntervalMinutes: 30,
      minAdvanceHours: 0,
      now,
    });
    // Last possible start for 150min before 18:00 is 15:30
    expect(slots.some((s) => s.label === "16:00")).toBe(false);
    expect(slots.some((s) => s.label === "15:30")).toBe(true);
  });

  it("7. atendimento que colide com almoço", () => {
    const busy = buildBusyIntervals({
      date: mon,
      appointments: [],
      blockedPeriods: [],
      lunchBreak: lunch,
    });
    const start = atDay(mon, 11, 30);
    const end = atDay(mon, 12, 30);
    expect(hasConflict(start, end, busy)).toBe(true);

    const slots = getAvailableSlots({
      date: mon,
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: lunch,
      blockedPeriods: [],
      appointments: [],
      slotIntervalMinutes: 30,
      now,
    });
    expect(slots.some((s) => s.label === "11:30")).toBe(false);
    expect(slots.some((s) => s.label === "12:00")).toBe(false);
    expect(slots.some((s) => s.label === "13:00")).toBe(true);
  });

  it("8. o próximo atendimento pode começar quando o anterior termina", () => {
    const existing = apt(atDay(mon, 10), atDay(mon, 11));
    const slots = getAvailableSlots({
      date: mon,
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: [],
      appointments: [existing],
      slotIntervalMinutes: 30,
      now,
    });
    expect(slots.some((s) => s.label === "11:00")).toBe(true);
    expect(slots.some((s) => s.label === "10:30")).toBe(false);
  });

  it("9. atendimento em dia fechado", () => {
    const sunday = addDays(mon, 6); // Sunday
    const slots = getAvailableSlots({
      date: sunday,
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: lunch,
      blockedPeriods: [],
      appointments: [],
      slotIntervalMinutes: 30,
      now: atDay(sunday, 8),
    });
    expect(slots).toHaveLength(0);
  });

  it("respeita duas faixas no mesmo dia", () => {
    const slots = getAvailableSlots({
      date: mon,
      durationMinutes: 60,
      schedule: weekdaySchedule.map((day) =>
        day.dayOfWeek === 1
          ? {
              ...day,
              ranges: [
                { startTime: "09:00", endTime: "12:00" },
                { startTime: "14:00", endTime: "18:00" },
              ],
            }
          : day,
      ),
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: [],
      appointments: [],
      slotIntervalMinutes: 30,
      now,
    });
    expect(slots.some((slot) => slot.label === "11:00")).toBe(true);
    expect(slots.some((slot) => slot.label === "12:00")).toBe(false);
    expect(slots.some((slot) => slot.label === "13:30")).toBe(false);
    expect(slots.some((slot) => slot.label === "14:00")).toBe(true);
  });

  it("ignora cancelados e no_show na ocupação", () => {
    const cancelled = apt(atDay(mon, 10), atDay(mon, 11), "cancelled");
    const noShow = apt(atDay(mon, 11), atDay(mon, 12), "no_show");
    const slots = getAvailableSlots({
      date: mon,
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: [],
      appointments: [cancelled, noShow],
      slotIntervalMinutes: 30,
      now,
    });
    expect(slots.some((s) => s.label === "10:00")).toBe(true);
    expect(slots.some((s) => s.label === "11:00")).toBe(true);
  });

  it("respeita bloqueios manuais", () => {
    const blocks: BlockedPeriod[] = [
      {
        id: "b1",
        startAt: atDay(mon, 14).toISOString(),
        endAt: atDay(mon, 16).toISOString(),
        reason: "Folga",
      },
    ];
    const slots = getAvailableSlots({
      date: mon,
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: blocks,
      appointments: [],
      slotIntervalMinutes: 30,
      now,
    });
    expect(slots.some((s) => s.label === "14:00")).toBe(false);
    expect(slots.some((s) => s.label === "15:00")).toBe(false);
    expect(slots.some((s) => s.label === "16:00")).toBe(true);
  });

  it("repete o bloqueio na mesma semana até a data final", () => {
    const blocks: BlockedPeriod[] = [
      {
        id: "b-week",
        startAt: atDay(mon, 14).toISOString(),
        endAt: atDay(mon, 16).toISOString(),
        reason: "Folga",
        recurrence: { frequency: "weekly", until: "2026-08-17" },
      },
    ];
    const params = {
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: blocks,
      appointments: [],
      slotIntervalMinutes: 30,
      now,
    };
    const openAt = (day: Date, label: string) =>
      getAvailableSlots({ ...params, date: day }).some((slot) => slot.label === label);

    expect(openAt(mon, "14:00")).toBe(false);
    expect(openAt(addDays(mon, 7), "15:00")).toBe(false);
    expect(openAt(addDays(mon, 1), "14:00")).toBe(true);
    expect(openAt(addDays(mon, 14), "14:00")).toBe(false);
    expect(openAt(addDays(mon, 21), "14:00")).toBe(true);
  });

  it("repete em dias úteis e para no sábado", () => {
    const tuesday = addDays(mon, 1);
    const blocks: BlockedPeriod[] = [
      {
        id: "b-days",
        startAt: atDay(tuesday, 9).toISOString(),
        endAt: atDay(tuesday, 10).toISOString(),
        reason: "Manutenção",
        recurrence: { frequency: "weekdays", until: "2026-08-10" },
      },
    ];
    const params = {
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: blocks,
      appointments: [],
      slotIntervalMinutes: 30,
      now,
    };
    expect(getAvailableSlots({ ...params, date: tuesday }).some((slot) => slot.label === "09:00")).toBe(false);
    expect(getAvailableSlots({ ...params, date: addDays(mon, 5) }).some((slot) => slot.label === "09:00")).toBe(true);
    expect(getAvailableSlots({ ...params, date: addDays(mon, 7) }).some((slot) => slot.label === "09:00")).toBe(false);
  });

  it("bloqueia a segunda inteira para sempre", () => {
    const blocks: BlockedPeriod[] = [
      {
        id: "b-off",
        startAt: startOfDay(mon).toISOString(),
        endAt: addDays(startOfDay(mon), 1).toISOString(),
        reason: "Folga",
        allDay: true,
        recurrence: { frequency: "weekly" },
      },
    ];
    const params = {
      durationMinutes: 60,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: blocks,
      appointments: [],
      slotIntervalMinutes: 30,
      now,
    };
    expect(getAvailableSlots({ ...params, date: mon })).toEqual([]);
    expect(getAvailableSlots({ ...params, date: addDays(mon, 364) })).toEqual([]);
    expect(getAvailableSlots({ ...params, date: addDays(mon, 1) }).length).toBeGreaterThan(0);
  });

  it("pending_payment ocupa horário", () => {
    const pending = apt(atDay(mon, 9), addMinutes(atDay(mon, 9), 90), "pending_payment");
    const slots = getAvailableSlots({
      date: mon,
      durationMinutes: 45,
      schedule: weekdaySchedule,
      lunchBreak: { enabled: false, startTime: "12:00", endTime: "13:00" },
      blockedPeriods: [],
      appointments: [pending],
      slotIntervalMinutes: 30,
      now,
    });
    expect(slots.some((s) => s.label === "09:00")).toBe(false);
    expect(slots.some((s) => s.label === "09:30")).toBe(false);
    expect(slots.some((s) => s.label === "10:30")).toBe(true);
  });
});
