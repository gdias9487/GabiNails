"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appointmentHistory, appointments, customers, services, studioSettings } from "@/db/schema";
import {
  addMinutesRecife,
  bookingDurationMinutes,
  isPublicSlot,
  recifeDateTime,
  ART_LEVEL_LABELS,
  SERVICES_WITH_ART,
} from "@/lib/booking-calendar";
import { findServiceByName } from "@/lib/service-price";
import { calculateDeposit, generateAppointmentCode, generateId, onlyDigits } from "@/lib/utils";

const SERVICE_IDS = new Set(["aplicacao", "banho", "esmaltacao", "manutencao-gel", "manutencao-banho", "art"]);

type ConfirmDepositInput = {
  service: string | null;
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
  const levelLabel = input.levelLabel?.trim() ?? "";
  const lines = Array.isArray(input.lines) ? input.lines.filter((line) => typeof line === "string").map((line) => line.trim()).filter(Boolean).slice(0, 6) : [];
  const service = input.service || null;
  if (name.length < 2 || name.length > 80) return fail("Diz o nome completo pra reservar.");
  if (phone.length < 10 || phone.length > 13) return fail("O WhatsApp precisa ter DDD e número.");
  if (email && (email.length > 120 || !email.includes("@"))) return fail("O e-mail não parece válido.");
  if (note.length > 500) return fail("A observação ficou longa demais.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "") || !isPublicSlot(input.time ?? "")) {
    return fail("Escolhe um dia e um horário da agenda.");
  }
  if (service && !SERVICE_IDS.has(service)) return fail("Esse serviço não está disponível.");
  if (levelLabel && !ART_LEVEL_LABELS.has(levelLabel)) return fail("Escolhe o nível da nail art.");
  if (levelLabel && service !== "art" && !(service && SERVICES_WITH_ART.has(service))) {
    return fail("A nail art junto vale para o alongamento.");
  }
  if (!service && lines.length === 0) return fail("Escolhe um serviço ou um extra pra continuar.");
  if (!Number.isFinite(input.total) || input.total < 0 || input.total > 5000) return fail("O valor do serviço não confere.");
  if (!/^GABI[A-F0-9]{8,32}$/.test(input.txid ?? "")) return fail("O pagamento não foi identificado.");
  const now = recifeNow();
  if (input.date < now.date || (input.date === now.date && input.time <= now.time)) {
    return fail("Esse horário já passou.");
  }
  return {
    ok: true as const,
    value: { name, phone, email, note, serviceLabel, levelLabel, lines, service, date: input.date, time: input.time, total: Math.round(input.total), txid: input.txid },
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

  const [settings] = await db.select({ depositAmount: studioSettings.depositAmount }).from(studioSettings).limit(1);
  const catalog = await db.select().from(services);
  const withArt = Boolean(draft.levelLabel) && draft.service !== "art";
  const quoted =
    (findServiceByName(catalog, draft.serviceLabel)?.priceOnRequest ?? false) ||
    (Boolean(draft.levelLabel) && (findServiceByName(catalog, "Nail art à mão livre")?.priceOnRequest ?? false));
  const deposit = quoted ? (settings?.depositAmount ?? 40) : calculateDeposit(draft.total, settings?.depositAmount ?? 40);
  const totalPrice = quoted ? 0 : draft.total;
  const startAt = recifeDateTime(draft.date, draft.time);
  const endAt = addMinutesRecife(startAt, bookingDurationMinutes(draft.service, withArt));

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

    const serviceName = draft.serviceLabel || draft.lines[0]?.split(":")[0] || "Atendimento";
    const service = findServiceByName(catalog, serviceName);
    const serviceId = service?.id ?? generateId("svc");
    if (!service) {
      await db.insert(services).values({
        id: serviceId,
        name: serviceName.slice(0, 80),
        description: "",
        price: draft.total,
        durationMinutes: bookingDurationMinutes(draft.service, withArt),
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
        draft.levelLabel ? (withArt ? `Nail art junto: ${draft.levelLabel}` : draft.levelLabel) : "",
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
      detail: `Pix simulado de R$ ${deposit}. A Gabi confirma depois do comprovante.`,
    });
  } catch (error) {
    if (uniqueViolation(error)) return { ok: true as const };
    return fail("Não consegui salvar o horário depois do sinal.");
  }

  return { ok: true as const };
}
