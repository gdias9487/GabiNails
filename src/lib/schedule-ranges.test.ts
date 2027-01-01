import { describe, expect, it } from "vitest";
import { attachScheduleRanges, lunchAppliesOn, normalizeSchedule, parseLunchDays, scheduleProblem, withRanges } from "@/lib/schedule-ranges";

describe("schedule ranges", () => {
  it("mantém a faixa única quando o dia ainda não tem lista", () => {
    const day = normalizeSchedule([{ dayOfWeek: 2, open: true, openTime: "09:00", closeTime: "17:00" }])[0];
    expect(day.ranges).toEqual([{ startTime: "09:00", endTime: "17:00" }]);
    expect(day.openTime).toBe("09:00");
    expect(day.closeTime).toBe("17:00");
  });

  it("usa a primeira abertura e o último fechamento quando há duas faixas", () => {
    const day = withRanges(
      { dayOfWeek: 2, open: true, openTime: "09:00", closeTime: "17:00" },
      [
        { startTime: "14:00", endTime: "18:00" },
        { startTime: "09:00", endTime: "12:00" },
      ],
    );
    expect(day.openTime).toBe("09:00");
    expect(day.closeTime).toBe("18:00");
    expect(day.ranges).toEqual([
      { startTime: "09:00", endTime: "12:00" },
      { startTime: "14:00", endTime: "18:00" },
    ]);
  });

  it("recusa faixas que se cruzam", () => {
    expect(
      scheduleProblem([
        {
          dayOfWeek: 2,
          open: true,
          openTime: "09:00",
          closeTime: "18:00",
          ranges: [
            { startTime: "09:00", endTime: "13:00" },
            { startTime: "12:00", endTime: "18:00" },
          ],
        },
      ]),
    ).toBe("As faixas do mesmo dia não podem se cruzar.");
  });

  it("completa o dia com a faixa salva quando a tabela nova ainda está vazia", () => {
    const [day] = attachScheduleRanges(
      [{ dayOfWeek: 1, open: true, openTime: "09:00", closeTime: "18:00" }],
      [],
    );
    expect(day.ranges).toEqual([{ startTime: "09:00", endTime: "18:00" }]);
  });

  it("aplica o almoço em todos os dias quando a lista ainda não existe", () => {
    expect(parseLunchDays(undefined)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(lunchAppliesOn({ enabled: true, days: [1, 2] }, 1)).toBe(true);
    expect(lunchAppliesOn({ enabled: true, days: [1, 2] }, 0)).toBe(false);
  });
});
