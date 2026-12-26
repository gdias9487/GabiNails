import { describe, expect, it } from "vitest";
import { startOfDay } from "date-fns";
import { agendaBlockRows } from "@/lib/agenda-blocks";
import type { BlockedPeriod } from "@/types";

const monday = startOfDay(new Date(2026, 11, 21));

function at(day: number, hour: number) {
  return new Date(2026, 11, day, hour).toISOString();
}

describe("agendaBlockRows", () => {
  const weekly: BlockedPeriod = {
    id: "blk-week",
    startAt: at(21, 14),
    endAt: at(21, 16),
    reason: "Folga da tarde",
    recurrence: { frequency: "weekly", until: "2026-12-31" },
  };
  const once: BlockedPeriod = {
    id: "blk-once",
    startAt: at(22, 9),
    endAt: at(22, 11),
    reason: "Consulta",
  };

  it("mostra o bloqueio do dia e a repetição da semana", () => {
    expect(agendaBlockRows([weekly], "hoje", monday).map((row) => row.reason)).toEqual(["Folga da tarde"]);
    expect(agendaBlockRows([weekly], "amanha", monday)).toEqual([]);
    expect(agendaBlockRows([once, weekly], "semana", monday).map((row) => row.reason)).toEqual([
      "Folga da tarde",
      "Consulta",
    ]);
  });

  it("lista a série uma vez quando o período é todos", () => {
    const forever: BlockedPeriod = { ...weekly, recurrence: { frequency: "weekly" } };
    const rows = agendaBlockRows([forever], "todos", monday);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.when).toContain("sempre");
    expect(rows[0]?.reason).toBe("Folga da tarde");
  });
});
