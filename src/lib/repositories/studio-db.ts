"use server";

import { eq } from "drizzle-orm";
import { DATA_VERSION, createSeedData, defaultSettings } from "@/data/seed";
import { requireAdmin } from "@/lib/admin-auth";
import { createCalendarEvent, deleteCalendarBlock, googleCalendarConfigured, upsertCalendarBlock } from "@/lib/google-calendar";
import { getDb } from "@/db";
import {
  appointmentHistory,
  appointmentOptions,
  appointments,
  blockedPeriods,
  customers,
  daySchedules,
  serviceCategories,
  serviceOptionServices,
  serviceOptions,
  services,
  studioSettings,
} from "@/db/schema";
import type {
  AppData,
  Appointment,
  AppointmentHistoryEntry,
  BlockedPeriod,
  Customer,
  Service,
  ServiceCategory,
  ServiceOption,
  StudioSettings,
} from "@/types";

function money(value: number) {
  return Math.round(Number(value) || 0);
}

function iso(value: Date | string | null | undefined) {
  if (!value) return "";
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function when(value: string) {
  return new Date(value);
}

export async function loadStudio(): Promise<AppData> {
  const db = getDb();
  const [categoryRows, serviceRows, optionRows, linkRows, customerRows, appointmentRows, optionLinkRows, historyRows, blockRows, settingsRows, scheduleRows] =
    await Promise.all([
      db.select().from(serviceCategories),
      db.select().from(services),
      db.select().from(serviceOptions),
      db.select().from(serviceOptionServices),
      db.select().from(customers),
      db.select().from(appointments),
      db.select().from(appointmentOptions),
      db.select().from(appointmentHistory),
      db.select().from(blockedPeriods),
      db.select().from(studioSettings),
      db.select().from(daySchedules),
    ]);

  const servicesByOption = new Map<string, string[]>();
  for (const link of linkRows) {
    const list = servicesByOption.get(link.optionId) ?? [];
    list.push(link.serviceId);
    servicesByOption.set(link.optionId, list);
  }

  const optionsByAppointment = new Map<string, string[]>();
  for (const link of optionLinkRows) {
    const list = optionsByAppointment.get(link.appointmentId) ?? [];
    list.push(link.optionId);
    optionsByAppointment.set(link.appointmentId, list);
  }

  const historyByAppointment = new Map<string, AppointmentHistoryEntry[]>();
  for (const entry of historyRows) {
    const list = historyByAppointment.get(entry.appointmentId) ?? [];
    list.push({
      id: entry.id,
      at: iso(entry.at),
      action: entry.action,
      detail: entry.detail ?? undefined,
    });
    historyByAppointment.set(entry.appointmentId, list);
  }
  for (const list of historyByAppointment.values()) {
    list.sort((a, b) => a.at.localeCompare(b.at));
  }

  const settingsRow = settingsRows[0];
  const settings: StudioSettings = settingsRow
    ? {
        businessName: settingsRow.businessName,
        professionalName: settingsRow.professionalName,
        phone: settingsRow.phone,
        email: settingsRow.email,
        address: settingsRow.address,
        addressComplement: settingsRow.addressComplement ?? undefined,
        depositAmount: settingsRow.depositAmount,
        availableDaysAhead: settingsRow.availableDaysAhead,
        minAdvanceHours: settingsRow.minAdvanceHours,
        slotIntervalMinutes: settingsRow.slotIntervalMinutes,
        schedule: scheduleRows
          .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
          .map((day) => ({
            dayOfWeek: day.dayOfWeek,
            open: day.open,
            openTime: day.openTime,
            closeTime: day.closeTime,
          })),
        lunchBreak: {
          enabled: settingsRow.lunchEnabled,
          startTime: settingsRow.lunchStart,
          endTime: settingsRow.lunchEnd,
        },
        cancellationPolicy: settingsRow.cancellationPolicy,
        whatsappMessage: settingsRow.whatsappMessage,
      }
    : defaultSettings;

  if (settings.schedule.length === 0) settings.schedule = defaultSettings.schedule;

  return {
    version: DATA_VERSION,
    categories: categoryRows.map(toCategory).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt")),
    services: serviceRows.map(toService),
    options: optionRows.map((row) => toOption(row, row.appliesToAllServices ? [] : (servicesByOption.get(row.id) ?? []))),
    customers: customerRows.map(toCustomer),
    appointments: appointmentRows.map((row) => toAppointment(row, optionsByAppointment.get(row.id) ?? [], historyByAppointment.get(row.id) ?? [])),
    blockedPeriods: blockRows.map(toBlock),
    settings,
    initializedAt: settingsRow ? iso(settingsRow.updatedAt) : "",
  };
}

export async function persistService(service: Service) {
  await requireAdmin();
  const db = getDb();
  await db
    .insert(services)
    .values({
      id: service.id,
      name: service.name,
      description: service.description,
      price: money(service.price),
      priceOnRequest: Boolean(service.priceOnRequest),
      durationMinutes: service.durationMinutes,
      categoryId: service.categoryId || null,
      active: service.active,
    })
    .onConflictDoUpdate({
      target: services.id,
      set: {
        name: service.name,
        description: service.description,
        price: money(service.price),
        priceOnRequest: Boolean(service.priceOnRequest),
        durationMinutes: service.durationMinutes,
        categoryId: service.categoryId || null,
        active: service.active,
        updatedAt: new Date(),
      },
    });
}

export async function persistCategory(category: ServiceCategory) {
  await requireAdmin();
  const db = getDb();
  await db
    .insert(serviceCategories)
    .values({
      id: category.id,
      name: category.name.trim(),
      sortOrder: category.sortOrder,
    })
    .onConflictDoUpdate({
      target: serviceCategories.id,
      set: {
        name: category.name.trim(),
        sortOrder: category.sortOrder,
        updatedAt: new Date(),
      },
    });
}

export async function removeCategory(id: string) {
  await requireAdmin();
  const db = getDb();
  await db.delete(serviceCategories).where(eq(serviceCategories.id, id));
}

export async function persistOption(option: ServiceOption) {
  await requireAdmin();
  const db = getDb();
  const appliesToAll = option.serviceIds.length === 0;
  await db
    .insert(serviceOptions)
    .values({
      id: option.id,
      name: option.name,
      description: option.description,
      priceAdjustment: money(option.priceAdjustment),
      durationAdjustmentMinutes: option.durationAdjustmentMinutes,
      active: option.active,
      appliesToAllServices: appliesToAll,
    })
    .onConflictDoUpdate({
      target: serviceOptions.id,
      set: {
        name: option.name,
        description: option.description,
        priceAdjustment: money(option.priceAdjustment),
        durationAdjustmentMinutes: option.durationAdjustmentMinutes,
        active: option.active,
        appliesToAllServices: appliesToAll,
        updatedAt: new Date(),
      },
    });
  await db.delete(serviceOptionServices).where(eq(serviceOptionServices.optionId, option.id));
  if (!appliesToAll) {
    await db.insert(serviceOptionServices).values(
      option.serviceIds.map((serviceId) => ({ optionId: option.id, serviceId })),
    );
  }
}

export async function persistCustomer(customer: Customer) {
  await requireAdmin();
  const db = getDb();
  const phone = customer.phone.replace(/\D/g, "");
  await db
    .insert(customers)
    .values({
      id: customer.id,
      name: customer.name,
      phone,
      email: customer.email || null,
      createdAt: when(customer.createdAt),
    })
    .onConflictDoUpdate({
      target: customers.id,
      set: {
        name: customer.name,
        phone,
        email: customer.email || null,
        updatedAt: new Date(),
      },
    });
}

async function paidDepositEvent(appointment: Appointment) {
  const db = getDb();
  const [customer] = await db.select().from(customers).where(eq(customers.id, appointment.customerId)).limit(1);
  const [service] = await db.select().from(services).where(eq(services.id, appointment.serviceId)).limit(1);
  const deposit = money(appointment.depositAmount);
  const total = money(appointment.totalPrice);
  const quote = Boolean(service?.priceOnRequest) && total <= 0;
  const serviceName = service?.name ?? "Atendimento";
  return {
    summary: `${customer?.name ?? "Cliente"} · ${serviceName}`,
    description: [
      `Sinal confirmado: R$ ${deposit}`,
      `Serviço: ${serviceName}`,
      quote ? "Total do serviço: a combinar" : `Total do serviço: R$ ${total}`,
      quote ? "Restante no dia: a combinar" : `Restante no dia: R$ ${Math.max(0, total - deposit)}`,
      customer?.phone ? `WhatsApp: ${customer.phone}` : "",
      customer?.email ? `E-mail: ${customer.email}` : "",
      appointment.notes ? `Observação: ${appointment.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    startAt: appointment.startAt,
    endAt: appointment.endAt,
  };
}

export async function persistAppointment(appointment: Appointment) {
  await requireAdmin();
  const db = getDb();
  const [previous] = await db
    .select({ status: appointments.status, googleEventId: appointments.googleEventId })
    .from(appointments)
    .where(eq(appointments.id, appointment.id))
    .limit(1);
  let googleEventId = appointment.googleEventId ?? previous?.googleEventId ?? null;
  const confirmingPaidDeposit =
    previous?.status === "pending_payment" &&
    appointment.status === "confirmed" &&
    money(appointment.depositAmount) > 0 &&
    !googleEventId;
  if (confirmingPaidDeposit && googleCalendarConfigured()) {
    const created = await createCalendarEvent(await paidDepositEvent(appointment));
    if (!created) throw new Error("Google Agenda não devolveu o evento.");
    googleEventId = created;
  }
  if ((appointment.status === "cancelled" || appointment.status === "expired") && googleEventId) {
    await deleteCalendarBlock(googleEventId);
    googleEventId = null;
  }
  const values = {
    id: appointment.id,
    code: appointment.code,
    customerId: appointment.customerId,
    serviceId: appointment.serviceId,
    startAt: when(appointment.startAt),
    endAt: when(appointment.endAt),
    status: appointment.status,
    totalPrice: money(appointment.totalPrice),
    depositAmount: money(appointment.depositAmount),
    notes: appointment.notes,
    googleEventId,
    expiresAt: appointment.expiresAt ? when(appointment.expiresAt) : null,
    createdAt: when(appointment.createdAt),
    updatedAt: when(appointment.updatedAt),
  };
  try {
    await db
      .insert(appointments)
      .values(values)
      .onConflictDoUpdate({
        target: appointments.id,
        set: {
          customerId: values.customerId,
          serviceId: values.serviceId,
          startAt: values.startAt,
          endAt: values.endAt,
          status: values.status,
          totalPrice: values.totalPrice,
          depositAmount: values.depositAmount,
          notes: values.notes,
          googleEventId: values.googleEventId,
          expiresAt: values.expiresAt,
          updatedAt: values.updatedAt,
        },
      });
  } catch (error) {
    if (confirmingPaidDeposit && googleEventId && googleEventId !== previous?.googleEventId) {
      await deleteCalendarBlock(googleEventId).catch(() => undefined);
    }
    throw error;
  }
  await db.delete(appointmentOptions).where(eq(appointmentOptions.appointmentId, appointment.id));
  if (appointment.optionIds.length > 0) {
    await db.insert(appointmentOptions).values(
      appointment.optionIds.map((optionId) => ({ appointmentId: appointment.id, optionId })),
    );
  }
  if (appointment.history.length > 0) {
    await db
      .insert(appointmentHistory)
      .values(
        appointment.history.map((entry) => ({
          id: entry.id,
          appointmentId: appointment.id,
          at: when(entry.at),
          action: entry.action,
          detail: entry.detail,
        })),
      )
      .onConflictDoNothing();
  }
}

export async function persistBlockedPeriod(block: BlockedPeriod, options?: { syncCalendar?: boolean }) {
  await requireAdmin();
  const db = getDb();
  const existing = await db
    .select({ googleEventId: blockedPeriods.googleEventId })
    .from(blockedPeriods)
    .where(eq(blockedPeriods.id, block.id))
    .limit(1);
  const previousId = existing[0]?.googleEventId ?? null;
  const syncCalendar = options?.syncCalendar !== false && googleCalendarConfigured();
  const googleEventId = syncCalendar ? await upsertCalendarBlock(block, previousId) : previousId;
  const values = {
    id: block.id,
    startAt: when(block.startAt),
    endAt: when(block.endAt),
    reason: block.reason,
    notes: block.notes,
    googleEventId,
    recurrence: block.recurrence?.frequency ?? null,
    recurrenceUntil: block.recurrence?.until ?? null,
    allDay: block.allDay ?? false,
  };
  try {
    await db
      .insert(blockedPeriods)
      .values(values)
      .onConflictDoUpdate({
        target: blockedPeriods.id,
        set: {
          startAt: values.startAt,
          endAt: values.endAt,
          reason: values.reason,
          notes: values.notes,
          googleEventId: values.googleEventId,
          recurrence: values.recurrence,
          recurrenceUntil: values.recurrenceUntil,
          allDay: values.allDay,
        },
      });
  } catch (error) {
    if (syncCalendar && googleEventId && googleEventId !== previousId) {
      await deleteCalendarBlock(googleEventId).catch(() => undefined);
    }
    throw error;
  }
}

export async function removeBlockedPeriod(id: string) {
  await requireAdmin();
  const db = getDb();
  const existing = await db
    .select({ googleEventId: blockedPeriods.googleEventId })
    .from(blockedPeriods)
    .where(eq(blockedPeriods.id, id))
    .limit(1);
  if (existing[0]?.googleEventId) await deleteCalendarBlock(existing[0].googleEventId);
  await db.delete(blockedPeriods).where(eq(blockedPeriods.id, id));
}

export async function removeAppointment(id: string) {
  await requireAdmin();
  const db = getDb();
  const [existing] = await db
    .select({ googleEventId: appointments.googleEventId })
    .from(appointments)
    .where(eq(appointments.id, id))
    .limit(1);
  if (existing?.googleEventId) await deleteCalendarBlock(existing.googleEventId);
  await db.delete(appointments).where(eq(appointments.id, id));
}

export async function persistSettings(settings: StudioSettings) {
  await requireAdmin();
  const db = getDb();
  const values = {
    id: 1,
    businessName: settings.businessName,
    professionalName: settings.professionalName,
    phone: settings.phone,
    email: settings.email,
    address: settings.address,
    addressComplement: settings.addressComplement,
    depositAmount: money(settings.depositAmount),
    availableDaysAhead: settings.availableDaysAhead,
    minAdvanceHours: settings.minAdvanceHours,
    slotIntervalMinutes: settings.slotIntervalMinutes,
    lunchEnabled: settings.lunchBreak.enabled,
    lunchStart: settings.lunchBreak.startTime,
    lunchEnd: settings.lunchBreak.endTime,
    cancellationPolicy: settings.cancellationPolicy,
    whatsappMessage: settings.whatsappMessage,
    updatedAt: new Date(),
  };
  await db.insert(studioSettings).values(values).onConflictDoUpdate({
    target: studioSettings.id,
    set: values,
  });
  await db.delete(daySchedules);
  await db.insert(daySchedules).values(
    settings.schedule.map((day) => ({
      dayOfWeek: day.dayOfWeek,
      open: day.open,
      openTime: day.openTime,
      closeTime: day.closeTime,
    })),
  );
}

export async function replaceStudio(data: AppData) {
  await requireAdmin();
  const db = getDb();
  await db.delete(appointmentHistory);
  await db.delete(appointmentOptions);
  await db.delete(appointments);
  await db.delete(serviceOptionServices);
  const existingBlocks = await db.select({ googleEventId: blockedPeriods.googleEventId }).from(blockedPeriods);
  for (const row of existingBlocks) {
    if (row.googleEventId) await deleteCalendarBlock(row.googleEventId);
  }
  await db.delete(blockedPeriods);
  await db.delete(customers);
  await db.delete(serviceOptions);
  await db.delete(services);
  await db.delete(serviceCategories);
  for (const category of data.categories) await persistCategory(category);
  for (const service of data.services) await persistService(service);
  for (const option of data.options) await persistOption(option);
  for (const customer of data.customers) await persistCustomer(customer);
  for (const appointment of data.appointments) await persistAppointment(appointment);
  for (const block of data.blockedPeriods) await persistBlockedPeriod(block, { syncCalendar: false });
  await persistSettings(data.settings);
}

export async function resetStudio(): Promise<AppData> {
  await requireAdmin();
  const seed = createSeedData();
  await replaceStudio(seed);
  return seed;
}

function toCategory(row: typeof serviceCategories.$inferSelect): ServiceCategory {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sortOrder,
  };
}

function toService(row: typeof services.$inferSelect): Service {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    priceOnRequest: row.priceOnRequest,
    durationMinutes: row.durationMinutes,
    categoryId: row.categoryId,
    active: row.active,
  };
}

function toOption(row: typeof serviceOptions.$inferSelect, serviceIds: string[]): ServiceOption {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    priceAdjustment: row.priceAdjustment,
    durationAdjustmentMinutes: row.durationAdjustmentMinutes,
    active: row.active,
    serviceIds,
  };
}

function toCustomer(row: typeof customers.$inferSelect): Customer {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email ?? undefined,
    createdAt: iso(row.createdAt),
  };
}

function toAppointment(
  row: typeof appointments.$inferSelect,
  optionIds: string[],
  history: AppointmentHistoryEntry[],
): Appointment {
  return {
    id: row.id,
    code: row.code,
    customerId: row.customerId,
    serviceId: row.serviceId,
    optionIds,
    startAt: iso(row.startAt),
    endAt: iso(row.endAt),
    status: row.status,
    totalPrice: row.totalPrice,
    depositAmount: row.depositAmount,
    notes: row.notes ?? undefined,
    googleEventId: row.googleEventId ?? undefined,
    expiresAt: row.expiresAt ? iso(row.expiresAt) : undefined,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    history,
  };
}

function toBlock(row: typeof blockedPeriods.$inferSelect): BlockedPeriod {
  const frequency = row.recurrence;
  return {
    id: row.id,
    startAt: iso(row.startAt),
    endAt: iso(row.endAt),
    reason: row.reason,
    notes: row.notes ?? undefined,
    googleEventId: row.googleEventId ?? undefined,
    allDay: row.allDay,
    recurrence:
      frequency === "daily" || frequency === "weekly" || frequency === "weekdays"
        ? { frequency, ...(row.recurrenceUntil ? { until: row.recurrenceUntil } : {}) }
        : undefined,
  };
}
