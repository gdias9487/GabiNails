import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appointmentHistory, appointments, customers, services } from "@/db/schema";
import { createCalendarEvent, googleCalendarConfigured } from "@/lib/google-calendar";
import { generateId } from "@/lib/utils";

function iso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function confirmPaidAppointment(appointmentId: string) {
  const db = getDb();
  const [appointment] = await db.select().from(appointments).where(eq(appointments.id, appointmentId)).limit(1);
  if (!appointment) return;

  const now = new Date();
  if (appointment.status === "pending_payment") {
    await db
      .update(appointments)
      .set({ status: "confirmed", updatedAt: now })
      .where(eq(appointments.id, appointmentId));
    await db.insert(appointmentHistory).values({
      id: generateId("hist"),
      appointmentId,
      at: now,
      action: "Agendamento confirmado",
      detail: `Sinal de R$ ${appointment.depositAmount} recebido no Pix.`,
    });
  }

  const [fresh] = await db.select().from(appointments).where(eq(appointments.id, appointmentId)).limit(1);
  if (!fresh || fresh.status !== "confirmed" || fresh.googleEventId || fresh.depositAmount <= 0) return;
  if (!googleCalendarConfigured()) return;

  const [customer] = await db.select().from(customers).where(eq(customers.id, fresh.customerId)).limit(1);
  const [service] = await db.select().from(services).where(eq(services.id, fresh.serviceId)).limit(1);
  const quote = Boolean(service?.priceOnRequest) && fresh.totalPrice <= 0;
  const serviceName = service?.name ?? "Atendimento";
  const eventId = await createCalendarEvent({
    summary: `${customer?.name ?? "Cliente"} · ${serviceName}`,
    description: [
      `Sinal confirmado: R$ ${fresh.depositAmount}`,
      `Serviço: ${serviceName}`,
      quote ? "Total do serviço: a combinar" : `Total do serviço: R$ ${fresh.totalPrice}`,
      quote ? "Restante no dia: a combinar" : `Restante no dia: R$ ${Math.max(0, fresh.totalPrice - fresh.depositAmount)}`,
      customer?.phone ? `WhatsApp: ${customer.phone}` : "",
      customer?.email ? `E-mail: ${customer.email}` : "",
      fresh.notes ? `Observação: ${fresh.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    startAt: iso(fresh.startAt),
    endAt: iso(fresh.endAt),
  });
  if (!eventId) throw new Error("Google Agenda não devolveu o evento.");
  await db
    .update(appointments)
    .set({ googleEventId: eventId, updatedAt: new Date() })
    .where(eq(appointments.id, appointmentId));
}
