import { config } from "dotenv";
import { count, sql } from "drizzle-orm";
import { defaultSettings } from "../src/data/seed";
import { getDb } from "../src/db";
import { appointments, customers, daySchedules, services, studioSettings } from "../src/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const db = getDb();

  await db
    .insert(studioSettings)
    .values({
      id: 1,
      businessName: defaultSettings.businessName,
      professionalName: defaultSettings.professionalName,
      phone: defaultSettings.phone,
      email: defaultSettings.email,
      address: defaultSettings.address,
      addressComplement: defaultSettings.addressComplement,
      depositAmount: defaultSettings.depositAmount,
      availableDaysAhead: defaultSettings.availableDaysAhead,
      minAdvanceHours: defaultSettings.minAdvanceHours,
      slotIntervalMinutes: defaultSettings.slotIntervalMinutes,
      lunchEnabled: defaultSettings.lunchBreak.enabled,
      lunchStart: defaultSettings.lunchBreak.startTime,
      lunchEnd: defaultSettings.lunchBreak.endTime,
      cancellationPolicy: defaultSettings.cancellationPolicy,
      whatsappMessage: defaultSettings.whatsappMessage,
    })
    .onConflictDoNothing();

  await db
    .insert(daySchedules)
    .values(
      defaultSettings.schedule.map((day) => ({
        dayOfWeek: day.dayOfWeek,
        open: day.open,
        openTime: day.openTime,
        closeTime: day.closeTime,
      })),
    )
    .onConflictDoNothing();

  const tables = await db.execute<{ table_name: string }>(sql`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
    order by table_name
  `);
  const [{ serviceCount }] = await db.select({ serviceCount: count() }).from(services);
  const [{ customerCount }] = await db.select({ customerCount: count() }).from(customers);
  const [{ appointmentCount }] = await db.select({ appointmentCount: count() }).from(appointments);
  const [settings] = await db.select({ businessName: studioSettings.businessName }).from(studioSettings);
  const [{ scheduleDays }] = await db.select({ scheduleDays: count() }).from(daySchedules);
  const version = await db.execute<{ version: string }>(sql`select version() as version`);

  console.log("tables:", tables.rows.map((row) => row.table_name).join(", "));
  console.log("studio:", settings?.businessName, "schedule days:", scheduleDays);
  console.log("counts:", {
    services: serviceCount,
    customers: customerCount,
    appointments: appointmentCount,
  });
  console.log("Postgres version:", version.rows[0]?.version);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
