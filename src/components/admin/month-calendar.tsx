"use client";

import { Button } from "@/components/ui/button";
import { addDateKey, monthGrid, recifeMonthLabel, recifeWeekday, startOfMonthKey } from "@/lib/studio-time";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function MonthCalendar({
  monthKey,
  todayKey,
  selectedKey,
  appointmentDays,
  blockedDays,
  onMonthChange,
  onSelect,
}: {
  monthKey: string;
  todayKey: string;
  selectedKey: string;
  appointmentDays: Set<string>;
  blockedDays: Set<string>;
  onMonthChange: (next: string) => void;
  onSelect: (dateKey: string) => void;
}) {
  const days = monthGrid(monthKey);
  const currentMonth = monthKey.slice(0, 7);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => onMonthChange(startOfMonthKey(addDateKey(monthKey, -1)))}>
          Anterior
        </Button>
        <p className="text-sm font-medium text-[var(--color-foreground)]">{recifeMonthLabel(monthKey)}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => onMonthChange(startOfMonthKey(addDateKey(startOfMonthKey(monthKey), 32)))}>
          Próximo
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[var(--color-muted-foreground)]">
        {WEEKDAYS.map((day, index) => (
          <span key={`${day}-${index}`}>{day}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((day) => {
          const inMonth = day.startsWith(currentMonth);
          const selected = day === selectedKey;
          const today = day === todayKey;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelect(day)}
              className={cn(
                "relative grid h-9 place-items-center rounded-lg text-sm transition-colors",
                inMonth ? "text-[var(--color-foreground)]" : "text-[var(--color-muted-foreground)]/60",
                selected && "bg-[var(--color-primary)] text-[var(--color-primary-foreground)]",
                !selected && today && "border border-[var(--color-primary)]",
                !selected && blockedDays.has(day) && "bg-[#d9cfc6]",
                !selected && !blockedDays.has(day) && "hover:bg-[var(--color-surface)]",
              )}
              aria-label={`${day}${appointmentDays.has(day) ? ", com agendamento" : ""}${blockedDays.has(day) ? ", com bloqueio" : ""}`}
              aria-pressed={selected}
            >
              {Number(day.slice(8))}
              <span className="absolute bottom-1 flex gap-0.5">
                {appointmentDays.has(day) ? <i className="h-1 w-1 rounded-full bg-current" /> : null}
                {blockedDays.has(day) ? <i className="h-1 w-1 rounded-full bg-[#6b4e3a]" /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function weekdayShort(dateKey: string) {
  return ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][recifeWeekday(dateKey)];
}
