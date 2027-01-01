import { describe, expect, it } from "vitest";
import { addMinutesRecife, bookingDurationMinutes, depositCalendarEvent, publicDaySlots, publicSlotBlocked, recifeDateTime } from "@/lib/booking-calendar";
import type { BlockedPeriod } from "@/types";

describe("depositCalendarEvent", () => {
  it("marca uma hora de esmaltação e o sinal confirmado", () => {
    const startAt = recifeDateTime("2026-11-30", "10:30");
    const endAt = addMinutesRecife(startAt, bookingDurationMinutes("esmaltacao"));
    const event = depositCalendarEvent({
      name: "Ana",
      serviceLabel: "Esmaltação em gel",
      levelLabel: "",
      lines: [],
      note: "",
      phone: "81999999999",
      email: "",
      total: 80,
      deposit: 40,
      startAt,
      endAt,
    });
    expect(startAt).toBe("2026-11-30T10:30:00-03:00");
    expect(endAt).toBe("2026-11-30T11:30:00-03:00");
    expect(event.summary).toBe("Ana · Esmaltação em gel");
    expect(event.description).toContain("Sinal confirmado: R$ 40");
    expect(event.description).toContain("Restante no dia: R$ 40");
  });

  it("soma o tempo de cada serviço escolhido", () => {
    expect(bookingDurationMinutes(["aplicacao", "art"])).toBe(270);
    expect(bookingDurationMinutes(["manutencao-gel", "art"])).toBe(240);
    expect(bookingDurationMinutes("aplicacao")).toBe(150);
    expect(bookingDurationMinutes("banho")).toBe(90);
    expect(bookingDurationMinutes("art")).toBe(120);
  });
});

describe("publicSlotBlocked", () => {
  const afternoon: BlockedPeriod = {
    id: "blk-afternoon",
    startAt: "2026-12-21T14:00:00-03:00",
    endAt: "2026-12-21T16:00:00-03:00",
    reason: "Folga",
  };

  it("fecha o horário que cruza o bloqueio e deixa o que só encosta", () => {
    expect(publicSlotBlocked("2026-12-21", "14:30", 90, [afternoon])).toBe(true);
    expect(publicSlotBlocked("2026-12-21", "16:00", 90, [afternoon])).toBe(false);
    expect(publicSlotBlocked("2026-12-21", "13:00", 90, [afternoon])).toBe(true);
    expect(publicSlotBlocked("2026-12-22", "14:30", 90, [afternoon])).toBe(false);
  });

  it("fecha o dia inteiro e repete na mesma semana", () => {
    const allDay: BlockedPeriod = {
      id: "blk-day",
      startAt: "2026-12-22T00:00:00-03:00",
      endAt: "2026-12-23T00:00:00-03:00",
      reason: "Folga",
      allDay: true,
    };
    const weekly: BlockedPeriod = {
      id: "blk-week",
      startAt: "2026-12-21T14:00:00-03:00",
      endAt: "2026-12-21T16:00:00-03:00",
      reason: "Folga",
      recurrence: { frequency: "weekly", until: "2026-12-31" },
    };
    expect(publicSlotBlocked("2026-12-22", "09:00", 60, [allDay])).toBe(true);
    expect(publicSlotBlocked("2026-12-23", "09:00", 60, [allDay])).toBe(false);
    expect(publicSlotBlocked("2026-12-21", "14:30", 90, [weekly])).toBe(true);
    expect(publicSlotBlocked("2026-12-22", "14:30", 90, [weekly])).toBe(false);
    expect(publicSlotBlocked("2026-12-28", "14:30", 90, [weekly])).toBe(true);
    expect(publicSlotBlocked("2027-01-04", "14:30", 90, [weekly])).toBe(false);
  });
});

describe("publicDaySlots", () => {
  const hours = { open: true, openTime: "09:00", closeTime: "18:00", lunch: { enabled: false, startTime: "12:00", endTime: "13:00" } };

  it("oferece o passo curto dentro da faixa e só o que termina até o fechamento", () => {
    const slots = publicDaySlots({
      date: "2026-12-22",
      durationMinutes: 60,
      slotIntervalMinutes: 30,
      hours,
      blocks: [],
      busy: [],
    });
    expect(slots[0]).toBe("09:00");
    expect(slots).toContain("09:30");
    expect(slots).toContain("17:00");
    expect(slots).not.toContain("17:30");
  });

  it("abre o próximo horário no fim do serviço já marcado", () => {
    const slots = publicDaySlots({
      date: "2026-12-22",
      durationMinutes: 60,
      slotIntervalMinutes: 30,
      hours,
      blocks: [],
      busy: [
        { startAt: "2026-12-22T09:00:00-03:00", endAt: "2026-12-22T10:45:00-03:00" },
        { startAt: "2026-12-22T10:45:00-03:00", endAt: "2026-12-22T11:45:00-03:00" },
      ],
    });
    expect(slots[0]).toBe("11:45");
    expect(slots).toContain("12:00");
    expect(slots).not.toContain("09:00");
    expect(slots).not.toContain("10:30");
  });

  it("pula o almoço, reabre no fim dele e fecha o dia fechado", () => {
    const withLunch = publicDaySlots({
      date: "2026-12-22",
      durationMinutes: 60,
      slotIntervalMinutes: 30,
      hours: { ...hours, lunch: { enabled: true, startTime: "12:00", endTime: "13:00" } },
      blocks: [],
      busy: [{ startAt: "2026-12-22T09:00:00-03:00", endAt: "2026-12-22T11:30:00-03:00" }],
    });
    expect(withLunch[0]).toBe("13:00");
    expect(withLunch).toContain("13:30");
    expect(withLunch).not.toContain("12:00");
    expect(withLunch).not.toContain("11:30");
    expect(
      publicDaySlots({
        date: "2026-12-22",
        durationMinutes: 60,
        slotIntervalMinutes: 30,
        hours: { ...hours, open: false },
        blocks: [],
        busy: [],
      }),
    ).toEqual([]);
  });

  it("só mostra o início em que o serviço longo ainda cabe", () => {
    const slots = publicDaySlots({
      date: "2026-12-22",
      durationMinutes: 150,
      slotIntervalMinutes: 30,
      hours: { ...hours, closeTime: "17:00", lunch: { enabled: true, startTime: "12:00", endTime: "13:00" } },
      blocks: [],
      busy: [],
    });
    expect(slots).toContain("09:00");
    expect(slots).toContain("09:30");
    expect(slots).not.toContain("10:00");
    expect(slots).toContain("13:00");
    expect(slots).toContain("14:30");
    expect(slots).not.toContain("15:00");
  });

  it("respeita duas faixas e não oferece o intervalo entre elas", () => {
    const slots = publicDaySlots({
      date: "2026-12-22",
      durationMinutes: 60,
      slotIntervalMinutes: 30,
      hours: {
        ...hours,
        ranges: [
          { startTime: "09:00", endTime: "12:00" },
          { startTime: "14:00", endTime: "18:00" },
        ],
      },
      blocks: [],
      busy: [],
    });
    expect(slots).toContain("09:00");
    expect(slots).toContain("11:00");
    expect(slots).not.toContain("11:30");
    expect(slots).not.toContain("12:00");
    expect(slots).not.toContain("13:30");
    expect(slots).toContain("14:00");
    expect(slots).toContain("17:00");
    expect(slots).not.toContain("17:30");
  });

  it("só corta o almoço nos dias marcados", () => {
    const tuesday = publicDaySlots({
      date: "2026-12-22",
      durationMinutes: 60,
      slotIntervalMinutes: 30,
      hours: { ...hours, lunch: { enabled: true, startTime: "12:00", endTime: "13:00", days: [2] } },
      blocks: [],
      busy: [],
    });
    const wednesday = publicDaySlots({
      date: "2026-12-23",
      durationMinutes: 60,
      slotIntervalMinutes: 30,
      hours: { ...hours, lunch: { enabled: true, startTime: "12:00", endTime: "13:00", days: [2] } },
      blocks: [],
      busy: [],
    });
    expect(tuesday).not.toContain("12:00");
    expect(wednesday).toContain("12:00");
  });
});
