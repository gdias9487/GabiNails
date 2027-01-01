const ZONE = "America/Recife";

export function recifeDateKey(value: Date | string = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function recifeClock(value: Date | string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(typeof value === "string" ? new Date(value) : value);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const hour = read("hour") === "24" ? "00" : read("hour");
  return `${hour}:${read("minute")}`;
}

export function recifeMinutes(value: Date | string) {
  const [hour, minute] = recifeClock(value).split(":").map(Number);
  return hour * 60 + minute;
}

export function recifeWeekday(dateKey: string) {
  return new Date(`${dateKey}T12:00:00-03:00`).getUTCDay();
}

export function recifeLongDate(dateKey: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${dateKey}T12:00:00-03:00`));
}

export function recifeMonthLabel(dateKey: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: ZONE,
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateKey}T12:00:00-03:00`));
}

export function addDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00-03:00`);
  date.setUTCDate(date.getUTCDate() + days);
  return recifeDateKey(date);
}

export function startOfWeekKey(dateKey: string) {
  const weekday = recifeWeekday(dateKey);
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDateKey(dateKey, offset);
}

export function startOfMonthKey(dateKey: string) {
  return `${dateKey.slice(0, 8)}01`;
}

export function endOfMonthKey(dateKey: string) {
  const [year, month] = dateKey.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${dateKey.slice(0, 8)}${String(last).padStart(2, "0")}`;
}

export function monthGrid(dateKey: string) {
  const first = startOfMonthKey(dateKey);
  const start = addDateKey(first, -((recifeWeekday(first) + 6) % 7));
  return Array.from({ length: 42 }, (_, index) => addDateKey(start, index));
}

export function parseClock(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function clockFromMinutes(total: number) {
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
