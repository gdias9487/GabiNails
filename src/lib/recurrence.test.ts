import { describe, expect, it } from "vitest";
import { googleRRule, recurrenceSummary } from "@/lib/recurrence";

describe("recorrência", () => {
  it("monta a regra semanal no fuso de Recife", () => {
    const rule = googleRRule({
      startAt: new Date("2026-08-03T12:00:00-03:00").toISOString(),
      recurrence: { frequency: "weekly", until: "2026-08-17" },
    });
    expect(rule).toBe("RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20260818T025959Z");
  });

  it("descreve a série em português", () => {
    const summary = recurrenceSummary({
      startAt: new Date(2026, 7, 3, 12).toISOString(),
      recurrence: { frequency: "weekly", until: "2026-08-17" },
    });
    expect(summary).toBe("Semanalmente na segunda-feira, até 17/08/2026");
  });

  it("repete para sempre quando não há data final", () => {
    const rule = googleRRule({
      startAt: new Date("2026-08-03T12:00:00-03:00").toISOString(),
      recurrence: { frequency: "weekly" },
    });
    expect(rule).toBe("RRULE:FREQ=WEEKLY;BYDAY=MO");
    const summary = recurrenceSummary({
      startAt: new Date(2026, 7, 3, 12).toISOString(),
      recurrence: { frequency: "weekly" },
    });
    expect(summary).toBe("Semanalmente na segunda-feira, sempre");
  });
});
