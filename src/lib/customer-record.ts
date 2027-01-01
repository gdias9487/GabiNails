import { parseISO } from "date-fns";
import type { Appointment, Customer } from "@/types";

const RECEIVED_DEPOSIT_STATUSES = new Set(["confirmed", "completed", "cancelled", "no_show"]);
const UPCOMING_STATUSES = new Set(["confirmed", "pending_payment"]);

export function customerInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function appointmentDurationMinutes(appointment: Appointment) {
  const start = parseISO(appointment.startAt).getTime();
  const end = parseISO(appointment.endAt).getTime();
  return Math.max(0, Math.round((end - start) / 60000));
}

export function receivedDeposit(appointment: Appointment) {
  if (!RECEIVED_DEPOSIT_STATUSES.has(appointment.status)) return 0;
  return Math.max(0, appointment.depositAmount || 0);
}

export function buildCustomerRecord(customer: Customer, appointments: Appointment[], now = new Date()) {
  const history = appointments
    .filter((appointment) => appointment.customerId === customer.id)
    .sort((a, b) => parseISO(b.startAt).getTime() - parseISO(a.startAt).getTime());
  const completed = history.filter((appointment) => appointment.status === "completed");
  const cancelled = history.filter((appointment) => appointment.status === "cancelled");
  const upcoming = [...history]
    .reverse()
    .find((appointment) => parseISO(appointment.startAt) >= now && UPCOMING_STATUSES.has(appointment.status));
  const lastVisit = completed.find((appointment) => parseISO(appointment.startAt) < now) ?? completed[0];
  const received = history.reduce((sum, appointment) => sum + receivedDeposit(appointment), 0);
  const estimated = history
    .filter((appointment) => appointment.status === "confirmed" || appointment.status === "completed")
    .reduce((sum, appointment) => sum + appointment.totalPrice, 0);

  return {
    customer,
    history,
    upcoming: history.filter((appointment) => parseISO(appointment.startAt) >= now),
    past: history.filter((appointment) => parseISO(appointment.startAt) < now),
    completedCount: completed.length,
    cancelledCount: cancelled.length,
    confirmedCount: history.filter((appointment) => appointment.status === "confirmed").length,
    appointmentCount: history.length,
    received,
    estimated,
    lastVisit,
    next: upcoming,
    hasFuture: Boolean(upcoming),
  };
}

export type CustomerRecord = ReturnType<typeof buildCustomerRecord>;
