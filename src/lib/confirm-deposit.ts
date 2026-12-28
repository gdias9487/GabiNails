"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appointmentHistory, appointments, blockedPeriods, customers, daySchedules, services, studioSettings } from "@/db/schema";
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
import { findServiceByName } from "@/lib/service-price";
import { calculateDeposit, generateAppointmentCode, generateId, onlyDigits } from "@/lib/utils";

const SERVICE_IDS = new Set(["aplicacao", "banho", "esmaltacao", "manutencao-gel", "manutencao-banho", "art", "art-complex"]);

type ConfirmDepositInput = {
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
  if (!/^GABI[A-F0-9]{8,32}$/.test(input.txid ?? "")) return fail("O pagamento não foi identificado.");
  const now = recifeNow();
  if (input.date < now.date || (input.date === now.date && input.time <= now.time)) {
    return fail("Esse horário já passou.");
  }
  return {
    ok: true as const,
    value: { name, phone, email, note, serviceLabel, lines, service, services, date: input.date, time: input.time, total: Math.round(input.total), txid: input.txid },
  };
}

export async function confirmDepositPayment(input: ConfirmDepositInput) {
  const parsed = readInput(input);
  if (!parsed.ok) return parsed;
  const draft = parsed.value;
  const db = getDb();

  const [existing] = await db
    .select({ id: appointments.id })
    .from(appointments)
    .where(eq(appointments.pixTxid, draft.txid))
    .limit(1);
  if (existing) return { ok: true as const };

  const [settings] = await db
    .select({
      depositAmount: studioSettings.depositAmount,
      slotIntervalMinutes: studioSettings.slotIntervalMinutes,
      lunchEnabled: studioSettings.lunchEnabled,
      lunchStart: studioSettings.lunchStart,
      lunchEnd: studioSettings.lunchEnd,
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
  const [scheduleRows, appointmentRows] = await Promise.all([
    db.select().from(daySchedules),
    db
      .select({ startAt: appointments.startAt, endAt: appointments.endAt, status: appointments.status })
      .from(appointments),
  ]);
  const offered = publicDaySlots({
    date: draft.date,
    durationMinutes: minutes,
    slotIntervalMinutes: settings?.slotIntervalMinutes ?? 30,
    hours: publicHoursFor(draft.date, scheduleRows, {
      enabled: settings?.lunchEnabled ?? false,
      startTime: settings?.lunchStart ?? "12:00",
      endTime: settings?.lunchEnd ?? "13:00",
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
    return fail("Esse horário não está mais livre. Escolhe outro.");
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
      status: "pending_payment",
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
      action: "Aguardando comprovante",
      detail: `Sinal de R$ ${deposit}. Confirmo depois do comprovante.`,
    });
  } catch (error) {
    if (uniqueViolation(error)) return { ok: true as const };
    return fail("Não consegui salvar o horário depois do sinal.");
  }

  return { ok: true as const };
}
