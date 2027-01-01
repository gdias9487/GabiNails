import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const appointmentStatus = pgEnum("appointment_status", [
  "pending_payment",
  "confirmed",
  "completed",
  "cancelled",
  "expired",
  "no_show",
]);

export const serviceCategories = pgTable("service_categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const services = pgTable("services", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  price: integer("price").notNull(),
  priceOnRequest: boolean("price_on_request").notNull().default(false),
  durationMinutes: integer("duration_minutes").notNull(),
  categoryId: text("category_id").references(() => serviceCategories.id, { onDelete: "set null" }),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceOptions = pgTable("service_options", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  priceAdjustment: integer("price_adjustment").notNull().default(0),
  durationAdjustmentMinutes: integer("duration_adjustment_minutes").notNull().default(0),
  active: boolean("active").notNull().default(true),
  appliesToAllServices: boolean("applies_to_all_services").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceOptionServices = pgTable(
  "service_option_services",
  {
    optionId: text("option_id")
      .notNull()
      .references(() => serviceOptions.id, { onDelete: "cascade" }),
    serviceId: text("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.optionId, table.serviceId] })],
);

export const customers = pgTable(
  "customers",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull().unique(),
    email: text("email"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("customers_name_idx").on(table.name)],
);

export const appointments = pgTable(
  "appointments",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id),
    serviceId: text("service_id")
      .notNull()
      .references(() => services.id),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    status: appointmentStatus("status").notNull(),
    totalPrice: integer("total_price").notNull(),
    depositAmount: integer("deposit_amount").notNull().default(0),
    notes: text("notes"),
    googleEventId: text("google_event_id"),
    pixTxid: text("pix_txid").unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("appointments_start_at_idx").on(table.startAt),
    index("appointments_customer_idx").on(table.customerId),
    index("appointments_status_idx").on(table.status),
    check("appointments_end_after_start", sql`${table.endAt} > ${table.startAt}`),
  ],
);

export const appointmentOptions = pgTable(
  "appointment_options",
  {
    appointmentId: text("appointment_id")
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    optionId: text("option_id")
      .notNull()
      .references(() => serviceOptions.id),
  },
  (table) => [primaryKey({ columns: [table.appointmentId, table.optionId] })],
);

export const appointmentHistory = pgTable(
  "appointment_history",
  {
    id: text("id").primaryKey(),
    appointmentId: text("appointment_id")
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    at: timestamp("at", { withTimezone: true }).notNull(),
    action: text("action").notNull(),
    detail: text("detail"),
  },
  (table) => [index("appointment_history_appointment_idx").on(table.appointmentId, table.at)],
);

export const blockedPeriods = pgTable(
  "blocked_periods",
  {
    id: text("id").primaryKey(),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    reason: text("reason").notNull(),
    notes: text("notes"),
    googleEventId: text("google_event_id"),
    recurrence: text("recurrence"),
    recurrenceUntil: date("recurrence_until"),
    allDay: boolean("all_day").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("blocked_periods_start_at_idx").on(table.startAt),
    check("blocked_periods_end_after_start", sql`${table.endAt} > ${table.startAt}`),
    check(
      "blocked_periods_recurrence_pair",
      sql`(${table.recurrence} is null and ${table.recurrenceUntil} is null) or (${table.recurrence} in ('daily', 'weekly', 'weekdays'))`,
    ),
  ],
);

export const studioSettings = pgTable(
  "studio_settings",
  {
    id: smallint("id").primaryKey().default(1),
    businessName: text("business_name").notNull(),
    professionalName: text("professional_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull(),
    address: text("address").notNull(),
    addressComplement: text("address_complement"),
    depositAmount: integer("deposit_amount").notNull(),
    availableDaysAhead: integer("available_days_ahead").notNull(),
    minAdvanceHours: integer("min_advance_hours").notNull(),
    slotIntervalMinutes: integer("slot_interval_minutes").notNull(),
    lunchEnabled: boolean("lunch_enabled").notNull(),
    lunchStart: text("lunch_start").notNull(),
    lunchEnd: text("lunch_end").notNull(),
    lunchDays: text("lunch_days").notNull().default("0,1,2,3,4,5,6"),
    bookingsClosed: boolean("bookings_closed").notNull().default(false),
    closedBookingsMessage: text("closed_bookings_message").notNull().default("As reservas estão fechadas no momento."),
    cancellationPolicy: text("cancellation_policy").notNull(),
    whatsappMessage: text("whatsapp_message").notNull(),
    adminPasswordHash: text("admin_password_hash"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("studio_settings_singleton", sql`${table.id} = 1`)],
);

export const pixCharges = pgTable("pix_charges", {
  txid: text("txid").primaryKey(),
  amount: integer("amount").notNull(),
  payload: text("payload").notNull(),
  pixCopy: text("pix_copy").notNull(),
  status: text("status").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const daySchedules = pgTable(
  "day_schedules",
  {
    dayOfWeek: smallint("day_of_week").primaryKey(),
    open: boolean("open").notNull(),
    openTime: text("open_time").notNull(),
    closeTime: text("close_time").notNull(),
  },
  (table) => [check("day_schedules_weekday", sql`${table.dayOfWeek} between 0 and 6`)],
);

export const dayScheduleRanges = pgTable(
  "day_schedule_ranges",
  {
    id: text("id").primaryKey(),
    dayOfWeek: smallint("day_of_week")
      .notNull()
      .references(() => daySchedules.dayOfWeek, { onDelete: "cascade" }),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    sortOrder: smallint("sort_order").notNull(),
  },
  (table) => [
    check("day_schedule_ranges_weekday", sql`${table.dayOfWeek} between 0 and 6`),
    check("day_schedule_ranges_order", sql`${table.endTime} > ${table.startTime}`),
  ],
);
