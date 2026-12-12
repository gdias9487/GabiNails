import { describe, expect, it } from "vitest";
import { addMinutesRecife, bookingDurationMinutes, depositCalendarEvent, recifeDateTime } from "@/lib/booking-calendar";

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

  it("soma o tempo da nail art quando ela vai junto com o alongamento", () => {
    expect(bookingDurationMinutes("aplicacao", true)).toBe(270);
    expect(bookingDurationMinutes("manutencao-gel", true)).toBe(240);
    expect(bookingDurationMinutes("aplicacao")).toBe(150);
    expect(bookingDurationMinutes("banho", true)).toBe(90);
    expect(bookingDurationMinutes("art", true)).toBe(120);
  });
});
