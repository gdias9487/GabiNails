import type { BlockedPeriod, BlockFrequency } from "@/types";

const WEEKDAY_RRULE = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
const WEEKDAY_NAME = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addYearsToDateKey(dateKey: string, years: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setFullYear(date.getFullYear() + years);
  return localDateKey(date);
}

/** Whether this calendar day gets a copy of the block's hours. */
export function blockOccursOn(block: BlockedPeriod, day: Date): boolean {
  const recurrence = block.recurrence;
  if (!recurrence) return false;
  const key = localDateKey(day);
  const startKey = localDateKey(new Date(block.startAt));
  if (key < startKey) return false;
  if (recurrence.until && key > recurrence.until) return false;
  if (recurrence.frequency === "daily") return true;
  if (recurrence.frequency === "weekdays") {
    const weekday = day.getDay();
    return weekday >= 1 && weekday <= 5;
  }
  return day.getDay() === new Date(block.startAt).getDay();
}

export function recurrenceSummary(block: Pick<BlockedPeriod, "startAt" | "recurrence">): string | null {
  if (!block.recurrence) return null;
  const phrase = frequencyPhrase(block.recurrence.frequency, new Date(block.startAt).getDay());
  if (!block.recurrence.until) return `${phrase}, sempre`;
  const until = block.recurrence.until.split("-");
  const untilLabel = until.length === 3 ? `${until[2]}/${until[1]}/${until[0]}` : block.recurrence.until;
  return `${phrase}, até ${untilLabel}`;
}

export function frequencyPhrase(frequency: BlockFrequency, weekday: number): string {
  if (frequency === "daily") return "Diariamente";
  if (frequency === "weekdays") return "Todos os dias da semana (segunda a sexta)";
  const name = WEEKDAY_NAME[weekday] ?? "semana";
  return weekday === 0 || weekday === 6 ? `Semanalmente no ${name}` : `Semanalmente na ${name}`;
}

/** Google Calendar RRULE. UNTIL is the end of the last civil day in America/Recife (UTC-3, no DST). */
export function googleRRule(block: Pick<BlockedPeriod, "startAt" | "recurrence">): string | null {
  if (!block.recurrence) return null;
  const until = block.recurrence.until ? `;UNTIL=${recifeEndOfDayUtcStamp(block.recurrence.until)}` : "";
  if (block.recurrence.frequency === "daily") return `RRULE:FREQ=DAILY${until}`;
  if (block.recurrence.frequency === "weekdays") {
    return `RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR${until}`;
  }
  const weekday = recifeWeekdayIndex(block.startAt);
  return `RRULE:FREQ=WEEKLY;BYDAY=${WEEKDAY_RRULE[weekday]}${until}`;
}

function recifeWeekdayIndex(iso: string): number {
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Recife",
    weekday: "short",
  }).format(new Date(iso));
  const index = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(label);
  return index >= 0 ? index : 0;
}

export function recifeEndOfDayUtcStamp(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + 1, 2, 59, 59));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${utc.getUTCFullYear()}${pad(utc.getUTCMonth() + 1)}${pad(utc.getUTCDate())}T${pad(utc.getUTCHours())}${pad(utc.getUTCMinutes())}${pad(utc.getUTCSeconds())}Z`;
}
