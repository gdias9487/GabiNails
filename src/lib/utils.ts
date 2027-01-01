import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function generateAppointmentCode(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `BN-${n}`;
}

export function overlaps(
  newStart: Date | number,
  newEnd: Date | number,
  existingStart: Date | number,
  existingEnd: Date | number
): boolean {
  const a = typeof newStart === "number" ? newStart : newStart.getTime();
  const b = typeof newEnd === "number" ? newEnd : newEnd.getTime();
  const c = typeof existingStart === "number" ? existingStart : existingStart.getTime();
  const d = typeof existingEnd === "number" ? existingEnd : existingEnd.getTime();
  return a < d && b > c;
}

export function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function calculateDeposit(totalPrice: number, depositAmount: number): number {
  return Math.min(totalPrice, depositAmount);
}

export function calculateRemaining(totalPrice: number, depositAmount: number): number {
  return Math.max(0, totalPrice - calculateDeposit(totalPrice, depositAmount));
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function localPhoneDigits(value: string): string {
  const digits = onlyDigits(value);
  if (digits.startsWith("55") && digits.length >= 12) return digits.slice(2);
  return digits;
}

export function formatCustomerPhone(value: string): string {
  return formatPhoneBR(localPhoneDigits(value)) || value;
}

export function formatPhoneBR(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : "";
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function whatsappUrl(phone: string, message?: string): string {
  const digits = onlyDigits(phone);
  const withCountry = digits.startsWith("55") ? digits : `55${digits}`;
  const base = `https://wa.me/${withCountry}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}
