import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { AppointmentStatus } from "@/types";
import { BRAND } from "@/lib/brand";

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatAppointmentAmount(totalPrice: number, priceOnRequest?: boolean): string {
  if (priceOnRequest && totalPrice <= 0) return "A combinar";
  return formatCurrency(totalPrice);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return h === 1 ? "1h" : `${h}h`;
  return `${h}h ${m}min`;
}

export function formatDateLong(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "EEEE, d 'de' MMMM", { locale: ptBR });
}

export function formatDateShort(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "dd/MM/yyyy", { locale: ptBR });
}

export function formatTime(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "HH:mm", { locale: ptBR });
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
}

export function formatWeekdayShort(date: Date): string {
  return format(date, "EEE", { locale: ptBR });
}

export function formatMonthShort(date: Date): string {
  return format(date, "MMM", { locale: ptBR });
}

export function statusLabel(status: AppointmentStatus): string {
  return BRAND.statusColors[status].label;
}

export function appointmentServiceNames(notes: string | undefined, serviceName: string | undefined): string[] {
  const line = notes?.split(/\r?\n/).find((item) => item.startsWith("Serviços:"));
  const listed = line
    ? line
        .slice("Serviços:".length)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
  const primary = serviceName?.trim() ?? "";
  const names = listed.length > 0 ? [...listed] : primary ? [primary] : [];
  if (primary && !names.some((name) => name.localeCompare(primary, "pt-BR", { sensitivity: "base" }) === 0)) {
    names.unshift(primary);
  }
  return names;
}
