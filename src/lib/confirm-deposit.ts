"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appointmentHistory, appointments, blockedPeriods, customers, dayScheduleRanges, daySchedules, pixCharges, services, studioSettings } from "@/db/schema";
import {
  addMinutesRecife,
  appointmentHoldsTime,
  bookingDurationMinutes,
  isBlockFrequency,
  isPublicSlot,
  publicDaySlots,
  publicHoursFor,
  PUBLIC_SERVICE_TITLES,
  recifeDateTime,
} from "@/lib/booking-calendar";
import type { BlockedPeriod } from "@/types";
import { confirmPaidAppointment } from "@/lib/confirm-paid-appointment";
import { createImmediateCharge, createPixTxid, efiConfigured, readImmediateCharge } from "@/lib/efi";
import { attachScheduleRanges, DEFAULT_CLOSED_BOOKINGS_MESSAGE, parseLunchDays } from "@/lib/schedule-ranges";
import { findServiceByName } from "@/lib/service-price";
import { calculateDeposit, generateAppointmentCode, generateId, onlyDigits } from "@/lib/utils";

const SERVICE_IDS = new Set(["aplicacao", "banho", "esmaltacao", "manutencao-gel", "manutencao-banho", "art", "art-complex"]);

export type ConfirmDepositInput = {
  service: string | null;
  services?: string[];
  serviceLabel: string;
  levelLabel: string;
  lines: string[];
  total: number;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
  note: string;
  txid: string;
};

function fail(message: string) {
  return { ok: false as const, message };
}

function uniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  if ("code" in error && (error as { code?: string }).code === "23505") return true;
  if ("cause" in error) return uniqueViolation((error as { cause?: unknown }).cause);
  return false;
}

function recifeNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Recife",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { date: `${read("year")}-${read("month")}-${read("day")}`, time: `${read("hour")}:${read("minute")}` };
}

function readInput(input: ConfirmDepositInput) {
  const name = input.name?.trim() ?? "";
  const phone = onlyDigits(input.phone ?? "");
  const email = input.email?.trim() ?? "";
  const note = input.note?.trim() ?? "";
  const serviceLabel = input.serviceLabel?.trim() ?? "";
  const lines = Array.isArray(input.lines) ? input.lines.filter((line) => typeof line === "string").map((line) => line.trim()).filter(Boolean).slice(0, 6) : [];
  const listed = Array.isArray(input.services) ? input.services.filter((id) => typeof id === "string" && id) : [];
  const services = (listed.length > 0 ? listed : input.service ? [input.service] : []).slice(0, 6);
  const service = services[0] ?? null;
  if (name.length < 2 || name.length > 80) return fail("Diz o nome completo pra reservar.");
  if (phone.length < 10 || phone.length > 13) return fail("O WhatsApp precisa ter DDD e número.");
  if (email && (email.length > 120 || !email.includes("@"))) return fail("O e-mail não parece válido.");
  if (note.length > 500) return fail("A observação ficou longa demais.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "") || !isPublicSlot(input.time ?? "")) {
    return fail("Escolhe um dia e um horário da agenda.");
  }
  if (services.some((id) => !SERVICE_IDS.has(id))) return fail("Esse serviço não está disponível.");
  if (services.length === 0 && lines.length === 0) return fail("Escolhe um serviço ou um extra pra continuar.");
  if (!Number.isFinite(input.total) || input.total < 0 || input.total > 5000) return fail("O valor do serviço não confere.");
  if (!/^[A-Za-z0-9]{26,35}$/.test(input.txid ?? "")) return fail("O pagamento não foi identificado.");
  const now = recifeNow();
  if (input.date < now.date || (input.date === now.date && input.time <= now.time)) {
    return fail("Esse horário já passou.");
  }
  return {
    ok: true as const,
    value: { name, phone, email, note, serviceLabel, lines, service, services, date: input.date, time: input.time, total: Math.round(input.total), txid: input.txid },
  };
}

async function bookingQuote(input: ConfirmDepositInput) {
  const parsed = readInput(input);
  if (!parsed.ok) return parsed;
  const draft = parsed.value;
  const db = getDb();
  const [settings] = await db
    .select({
      depositAmount: studioSettings.depositAmount,
      slotIntervalMinutes: studioSettings.slotIntervalMinutes,
      lunchEnabled: studioSettings.lunchEnabled,
      lunchStart: studioSettings.lunchStart,
      lunchEnd: studioSettings.lunchEnd,
      lunchDays: studioSettings.lunchDays,
      bookingsClosed: studioSettings.bookingsClosed,
      closedBookingsMessage: studioSettings.closedBookingsMessage,
    })
    .from(studioSettings)
    .limit(1);
  const catalog = await db.select().from(services);
  const names = draft.services.map((id) => PUBLIC_SERVICE_TITLES[id]).filter(Boolean);
  const quoted = names.some((name) => findServiceByName(catalog, name)?.priceOnRequest ?? false);
  const deposit = quoted ? (settings?.depositAmount ?? 40) : calculateDeposit(draft.total, settings?.depositAmount ?? 40);
  return { ok: true as const, draft, settings, catalog, names, quoted, deposit };
}

export async function createDepositCharge(input: ConfirmDepositInput) {
  if (!efiConfigured()) return fail("O Pix ainda não está configurado.");
  let requestTxid = /^[A-Za-z0-9]{26,35}$/.test(input.txid ?? "") ? input.txid : createPixTxid();
  const db = getDb();
  if (/^[A-Za-z0-9]{26,35}$/.test(input.txid ?? "")) {
    const [current] = await db.select().from(pixCharges).where(eq(pixCharges.txid, input.txid)).limit(1);
    if (current && (current.status === "paid" || current.expiresAt.getTime() > Date.now())) {
      return {
        ok: true as const,
        txid: current.txid,
        pixCopy: current.pixCopy,
        deposit: current.amount,
        expiresAt: current.expiresAt.getTime(),
      };
    }
    if (current) requestTxid = createPixTxid();
  }
  const prepared = await bookingQuote({ ...input, txid: requestTxid });
  if (!prepared.ok) return prepared;
  if (prepared.settings?.bookingsClosed) {
    return fail(prepared.settings.closedBookingsMessage?.trim() || DEFAULT_CLOSED_BOOKINGS_MESSAGE);
  }

  const slot = await slotStillOpen(prepared.draft, prepared.settings);
  if (!slot) return fail("Esse horário não está mais livre. Escolhe outro.");

  const txid = requestTxid;
  const expiresIn = 15 * 60;
  try {
    const charge = await createImmediateCharge({ txid, amount: prepared.deposit, expiresIn });
    const expiresAt = new Date(Date.now() + expiresIn * 1000);
    await db
      .insert(pixCharges)
      .values({
        txid: charge.txid,
        amount: prepared.deposit,
        payload: JSON.stringify({ ...input, txid: charge.txid }),
        pixCopy: charge.pixCopy,
        status: "active",
        expiresAt,
      })
      .onConflictDoNothing();
    return { ok: true as const, txid: charge.txid, pixCopy: charge.pixCopy, deposit: prepared.deposit, expiresAt: expiresAt.getTime() };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Não consegui gerar o Pix do sinal.");
  }
}

export async function confirmDepositPayment(input: ConfirmDepositInput) {
  const db = getDb();
  const txid = input.txid ?? "";
  const [charge] = await db.select().from(pixCharges).where(eq(pixCharges.txid, txid)).limit(1);
  if (!charge) return fail("O pagamento não foi identificado.");
  let paid = false;
  try {
    const remote = await readImmediateCharge(txid);
    paid = remote.status === "CONCLUIDA" && Number(remote.amount) === charge.amount;
  } catch {
    return fail("Ainda não consegui confirmar o Pix.");
  }
  if (!paid) return fail("O Pix do sinal ainda não caiu.");
  const stored = JSON.parse(charge.payload) as ConfirmDepositInput;
  const parsed = readInput({ ...stored, txid });
  if (!parsed.ok) return parsed;
  const draft = parsed.value;

  const [existing] = await db
    .select({ id: appointments.id })
    .from(appointments)
    .where(eq(appointments.pixTxid, draft.txid))
    .limit(1);
  if (existing) {
    try {
      await confirmPaidAppointment(existing.id);
      return { ok: true as const };
    } catch (error) {
      return fail(error instanceof Error ? error.message : "O Pix caiu, mas não consegui colocar o horário na agenda.");
    }
  }

  const [settings] = await db
    .select({
      depositAmount: studioSettings.depositAmount,
      slotIntervalMinutes: studioSettings.slotIntervalMinutes,
      lunchEnabled: studioSettings.lunchEnabled,
      lunchStart: studioSettings.lunchStart,
      lunchEnd: studioSettings.lunchEnd,
      lunchDays: studioSettings.lunchDays,
    })
    .from(studioSettings)
    .limit(1);
  const catalog = await db.select().from(services);
  const names = draft.services.map((id) => PUBLIC_SERVICE_TITLES[id]).filter(Boolean);
  const quoted = names.some((name) => findServiceByName(catalog, name)?.priceOnRequest ?? false);
  const deposit = quoted ? (settings?.depositAmount ?? 40) : calculateDeposit(draft.total, settings?.depositAmount ?? 40);
  const totalPrice = quoted ? 0 : draft.total;
  const minutes = bookingDurationMinutes(draft.services);
  const startAt = recifeDateTime(draft.date, draft.time);
  const endAt = addMinutesRecife(startAt, minutes);
  const blockRows = await db.select().from(blockedPeriods);
  const blocks: BlockedPeriod[] = blockRows.map((row) => ({
    id: row.id,
    startAt: row.startAt instanceof Date ? row.startAt.toISOString() : new Date(row.startAt).toISOString(),
    endAt: row.endAt instanceof Date ? row.endAt.toISOString() : new Date(row.endAt).toISOString(),
    reason: row.reason,
    allDay: row.allDay,
    recurrence: isBlockFrequency(row.recurrence)
      ? {
          frequency: row.recurrence,
          ...(row.recurrenceUntil ? { until: String(row.recurrenceUntil).slice(0, 10) } : {}),
        }
      : undefined,
  }));
  const [scheduleRows, rangeRows, appointmentRows] = await Promise.all([
    db.select().from(daySchedules),
    db.select().from(dayScheduleRanges),
    db
      .select({ startAt: appointments.startAt, endAt: appointments.endAt, status: appointments.status })
      .from(appointments),
  ]);
  const offered = publicDaySlots({
    date: draft.date,
    durationMinutes: minutes,
    slotIntervalMinutes: settings?.slotIntervalMinutes ?? 30,
    hours: publicHoursFor(draft.date, attachScheduleRanges(scheduleRows, rangeRows), {
      enabled: settings?.lunchEnabled ?? false,
      startTime: settings?.lunchStart ?? "12:00",
      endTime: settings?.lunchEnd ?? "13:00",
      days: parseLunchDays(settings?.lunchDays),
    }),
    blocks,
    busy: appointmentRows
      .filter((row) => appointmentHoldsTime(row.status))
      .map((row) => ({
        startAt: row.startAt instanceof Date ? row.startAt.toISOString() : new Date(row.startAt).toISOString(),
        endAt: row.endAt instanceof Date ? row.endAt.toISOString() : new Date(row.endAt).toISOString(),
      })),
  });
  if (!offered.includes(draft.time)) {
    await db.update(pixCharges).set({ status: "paid" }).where(eq(pixCharges.txid, txid));
    return fail("O Pix caiu, mas esse horário não está mais livre. Fala comigo no WhatsApp.");
  }

  try {
    const [customer] = await db.select().from(customers).where(eq(customers.phone, draft.phone)).limit(1);
    const customerId = customer?.id ?? generateId("cus");
    if (!customer) {
      await db.insert(customers).values({
        id: customerId,
        name: draft.name,
        phone: draft.phone,
        email: draft.email || null,
      });
    } else {
      await db
        .update(customers)
        .set({ name: draft.name, email: draft.email || customer.email, updatedAt: new Date() })
        .where(eq(customers.id, customer.id));
    }

    const serviceName = names[0] || draft.lines[0]?.split(":")[0] || "Atendimento";
    const service = findServiceByName(catalog, serviceName);
    const serviceId = service?.id ?? generateId("svc");
    if (!service) {
      await db.insert(services).values({
        id: serviceId,
        name: serviceName.slice(0, 80),
        description: "",
        price: draft.total,
        durationMinutes: minutes,
        active: true,
      });
    }

    const appointmentId = generateId("apt");
    const now = new Date();
    await db.insert(appointments).values({
      id: appointmentId,
      code: generateAppointmentCode(),
      customerId,
      serviceId,
      startAt: new Date(startAt),
      endAt: new Date(endAt),
      status: "confirmed",
      totalPrice,
      depositAmount: deposit,
      notes: [
        names.length > 1 ? `Serviços: ${names.join(", ")}` : "",
        ...draft.lines,
        quoted ? "Valor a combinar." : "",
        draft.note,
      ]
        .filter(Boolean)
        .join("\n") || null,
      pixTxid: draft.txid,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(appointmentHistory).values({
      id: generateId("hist"),
      appointmentId,
      at: now,
      action: "Agendamento confirmado",
      detail: `Sinal de R$ ${deposit} recebido no Pix.`,
    });
    await db.update(pixCharges).set({ status: "paid" }).where(eq(pixCharges.txid, txid));
    await confirmPaidAppointment(appointmentId);
  } catch (error) {
    if (uniqueViolation(error)) {
      await db.update(pixCharges).set({ status: "paid" }).where(eq(pixCharges.txid, txid));
      const [saved] = await db.select({ id: appointments.id }).from(appointments).where(eq(appointments.pixTxid, draft.txid)).limit(1);
      if (saved) {
        try {
          await confirmPaidAppointment(saved.id);
        } catch (calendarError) {
          return fail(calendarError instanceof Error ? calendarError.message : "O Pix caiu, mas não consegui colocar o horário na agenda.");
        }
      }
      return { ok: true as const };
    }
    return fail(error instanceof Error && error.message.startsWith("Google Agenda")
      ? error.message
      : "Não consegui salvar o horário depois do sinal.");
  }

  return { ok: true as const };
}

async function slotStillOpen(
  draft: { date: string; time: string; services: string[] },
  settings: { slotIntervalMinutes: number; lunchEnabled: boolean; lunchStart: string; lunchEnd: string; lunchDays?: string } | undefined,
) {
  const db = getDb();
  const minutes = bookingDurationMinutes(draft.services);
  const blockRows = await db.select().from(blockedPeriods);
  const blocks: BlockedPeriod[] = blockRows.map((row) => ({
    id: row.id,
    startAt: row.startAt instanceof Date ? row.startAt.toISOString() : new Date(row.startAt).toISOString(),
    endAt: row.endAt instanceof Date ? row.endAt.toISOString() : new Date(row.endAt).toISOString(),
    reason: row.reason,
    allDay: row.allDay,
    recurrence: isBlockFrequency(row.recurrence)
      ? {
          frequency: row.recurrence,
          ...(row.recurrenceUntil ? { until: String(row.recurrenceUntil).slice(0, 10) } : {}),
        }
      : undefined,
  }));
  const [scheduleRows, rangeRows, appointmentRows] = await Promise.all([
    db.select().from(daySchedules),
    db.select().from(dayScheduleRanges),
    db.select({ startAt: appointments.startAt, endAt: appointments.endAt, status: appointments.status }).from(appointments),
  ]);
  const offered = publicDaySlots({
    date: draft.date,
    durationMinutes: minutes,
    slotIntervalMinutes: settings?.slotIntervalMinutes ?? 30,
    hours: publicHoursFor(draft.date, attachScheduleRanges(scheduleRows, rangeRows), {
      enabled: settings?.lunchEnabled ?? false,
      startTime: settings?.lunchStart ?? "12:00",
      endTime: settings?.lunchEnd ?? "13:00",
      days: parseLunchDays(settings?.lunchDays),
    }),
    blocks,
    busy: appointmentRows
      .filter((row) => appointmentHoldsTime(row.status))
      .map((row) => ({
        startAt: row.startAt instanceof Date ? row.startAt.toISOString() : new Date(row.startAt).toISOString(),
        endAt: row.endAt instanceof Date ? row.endAt.toISOString() : new Date(row.endAt).toISOString(),
      })),
  });
  return offered.includes(draft.time);
}
