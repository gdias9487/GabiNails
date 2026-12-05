import { describe, expect, it } from "vitest";
import { calendarEventBody, googleCalendarConfigured } from "@/lib/google-calendar";

describe("calendarEventBody", () => {
  it("manda o horário de Recife e o motivo do bloqueio", () => {
    const body = calendarEventBody({
      reason: "Almoço",
      notes: "  ",
      startAt: "2026-11-29T12:00:00.000Z",
      endAt: "2026-11-29T13:00:00.000Z",
    });
    expect(body.summary).toBe("Almoço");
    expect(body.description).toBe("Bloqueio criado no painel da Gabi.");
    expect(body.start).toEqual({ dateTime: "2026-11-29T12:00:00.000Z", timeZone: "America/Recife" });
    expect(body.end).toEqual({ dateTime: "2026-11-29T13:00:00.000Z", timeZone: "America/Recife" });
  });

  it("manda o dia inteiro sem horário", () => {
    const body = calendarEventBody({
      reason: "Folga",
      startAt: "2026-12-07T03:00:00.000Z",
      endAt: "2026-12-08T03:00:00.000Z",
      allDay: true,
      recurrence: { frequency: "weekly" },
    });
    expect(body.start).toEqual({ date: "2026-12-07" });
    expect(body.end).toEqual({ date: "2026-12-08" });
    expect(body.recurrence).toEqual(["RRULE:FREQ=WEEKLY;BYDAY=MO"]);
  });

  it("fica desligado sem as três variáveis", () => {
    const previous = {
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY,
      calendar: process.env.GOOGLE_CALENDAR_ID,
    };
    delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    delete process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
    delete process.env.GOOGLE_CALENDAR_ID;
    expect(googleCalendarConfigured()).toBe(false);
    if (previous.email) process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = previous.email;
    if (previous.key) process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY = previous.key;
    if (previous.calendar) process.env.GOOGLE_CALENDAR_ID = previous.calendar;
  });
});
