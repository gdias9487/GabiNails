import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { getDb } from "../src/db";
import {
  appointmentHistory,
  appointmentOptions,
  appointments,
  blockedPeriods,
  serviceOptionServices,
  serviceOptions,
} from "../src/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

const CUSTOMERS = [
  "cus_demo01",
  "cus_demo02",
  "cus_demo03",
  "cus_demo04",
  "cus_demo05",
  "cus_demo06",
  "cus_demo07",
  "cus_demo08",
  "cus_demo09",
  "cus_demo10",
  "cus_demo11",
  "cus_demo12",
] as const;

const SERVICES = {
  banho: { id: "svc_d9f2yaemso3n", price: 125, minutes: 60 },
  esmalta: { id: "svc_bqsmt0lzwpq9", price: 80, minutes: 40 },
  aplicacao: { id: "svc_demo_aplicacao", price: 170, minutes: 100 },
  manutencao: { id: "svc_demo_manutencao", price: 120, minutes: 90 },
  manutencaoBanho: { id: "svc_dansz7e0pi3u", price: 105, minutes: 60 },
  art: { id: "svc_demo_art", price: 0, minutes: 120 },
} as const;

const LONG_NAILS = "opt_k1sbt3guncve";
const REMOVAL = "opt_mock_remocao";
const REMOVAL_NAIL = "opt_mock_remocao_unha";
const REPAIR = "opt_mock_recolocacao";

type Status = "pending_payment" | "confirmed" | "completed" | "cancelled" | "expired" | "no_show";

type Visit = {
  id: string;
  code: string;
  day: string;
  time: string;
  customer: (typeof CUSTOMERS)[number];
  service: keyof typeof SERVICES;
  status: Status;
  total?: number;
  deposit?: number;
  notes?: string;
  options?: string[];
};

function at(day: string, time: string) {
  return new Date(`${day}T${time}:00-03:00`);
}

function plus(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

function weekday(day: string) {
  return at(day, "12:00").getUTCDay();
}

const visits: Visit[] = [
  { id: "apt_mock_hoje_1", code: "MOCK-1801", day: "2026-12-18", time: "09:00", customer: "cus_demo01", service: "esmalta", status: "completed", notes: "Francesinha rosa." },
  { id: "apt_mock_hoje_2", code: "MOCK-1802", day: "2026-12-18", time: "10:30", customer: "cus_demo03", service: "banho", status: "completed", options: [LONG_NAILS], notes: "Unhas quadradas." },
  { id: "apt_mock_hoje_3", code: "MOCK-1803", day: "2026-12-18", time: "14:00", customer: "cus_demo04", service: "aplicacao", status: "confirmed", options: [LONG_NAILS], notes: "Primeira aplicação, tamanho longo." },
  { id: "apt_mock_hoje_4", code: "MOCK-1804", day: "2026-12-18", time: "16:30", customer: "cus_demo05", service: "manutencaoBanho", status: "pending_payment", notes: "Aguardando o comprovante do sinal." },
  { id: "apt_mock_d16", code: "MOCK-1601", day: "2026-12-16", time: "10:00", customer: "cus_demo06", service: "manutencao", status: "completed" },
  { id: "apt_mock_d17", code: "MOCK-1701", day: "2026-12-17", time: "14:00", customer: "cus_demo07", service: "banho", status: "completed", options: [REPAIR] },
  { id: "apt_mock_d21", code: "MOCK-2101", day: "2026-12-21", time: "10:30", customer: "cus_demo08", service: "manutencao", status: "confirmed", options: [REMOVAL] },
  { id: "apt_mock_d22", code: "MOCK-2201", day: "2026-12-22", time: "13:00", customer: "cus_demo09", service: "art", status: "confirmed", notes: "Valor a combinar. Referência de borboletas." },
  { id: "apt_mock_d23", code: "MOCK-2301", day: "2026-12-23", time: "09:30", customer: "cus_demo10", service: "aplicacao", status: "confirmed", options: [REMOVAL_NAIL] },
  { id: "apt_mock_d26", code: "MOCK-2601", day: "2026-12-26", time: "10:00", customer: "cus_demo11", service: "esmalta", status: "confirmed" },
  { id: "apt_mock_d29", code: "MOCK-2901", day: "2026-12-29", time: "15:00", customer: "cus_demo12", service: "manutencaoBanho", status: "pending_payment" },
  { id: "apt_mock_d20", code: "MOCK-2001", day: "2026-12-20", time: "11:00", customer: "cus_demo02", service: "banho", status: "cancelled", notes: "Avisou com antecedência. O sinal pode ser reaproveitado." },
  { id: "apt_mock_d11", code: "MOCK-1101", day: "2026-12-11", time: "15:00", customer: "cus_demo01", service: "esmalta", status: "no_show" },
  { id: "apt_mock_d03", code: "MOCK-0301", day: "2026-12-03", time: "11:00", customer: "cus_demo12", service: "banho", status: "expired" },
  { id: "apt_mock_d08", code: "MOCK-0801", day: "2026-12-08", time: "10:00", customer: "cus_demo02", service: "aplicacao", status: "completed", options: [LONG_NAILS] },
  { id: "apt_mock_d09", code: "MOCK-0901", day: "2026-12-09", time: "14:00", customer: "cus_demo03", service: "art", status: "completed", total: 160, notes: "Arte fechada em R$ 160." },
  { id: "apt_mock_d10", code: "MOCK-1001", day: "2026-12-10", time: "09:30", customer: "cus_demo04", service: "manutencao", status: "completed" },
  { id: "apt_mock_d12", code: "MOCK-1201", day: "2026-12-12", time: "13:00", customer: "cus_demo05", service: "banho", status: "completed", options: [REMOVAL_NAIL] },
  { id: "apt_mock_d14", code: "MOCK-1401", day: "2026-12-14", time: "11:00", customer: "cus_demo06", service: "esmalta", status: "completed" },
  { id: "apt_mock_jan", code: "MOCK-0105", day: "2027-01-05", time: "10:00", customer: "cus_demo07", service: "aplicacao", status: "confirmed", notes: "Retorno de janeiro." },
];

for (let month = 1; month <= 10; month++) {
  const monthKey = String(month).padStart(2, "0");
  const days = [`2026-${monthKey}-06`, `2026-${monthKey}-20`];
  days.forEach((day, index) => {
    const shifted = weekday(day) === 0 ? day.replace(/-\d{2}$/, index === 0 ? "-07" : "-21") : day;
    const service = (["banho", "esmalta", "aplicacao", "manutencao", "manutencaoBanho"] as const)[(month + index) % 5];
    visits.push({
      id: `apt_mock_y${monthKey}${index + 1}`,
      code: `MOCK-Y${monthKey}${index + 1}`,
      day: shifted,
      time: index === 0 ? "10:00" : "14:30",
      customer: CUSTOMERS[(month + index) % CUSTOMERS.length],
      service,
      status: "completed",
    });
  });
}

function historyFor(visit: Visit, start: Date) {
  const created = plus(start, -2 * 24 * 60);
  const rows = [
    {
      id: `hist_${visit.id}_1`,
      appointmentId: visit.id,
      at: created,
      action: "Agendamento criado",
      detail: "Horário de exemplo para a visão do painel.",
    },
  ];
  if (visit.status === "confirmed" || visit.status === "completed") {
    rows.push({
      id: `hist_${visit.id}_2`,
      appointmentId: visit.id,
      at: plus(created, 30),
      action: "Sinal confirmado",
      detail: "Comprovante recebido no WhatsApp.",
    });
  }
  if (visit.status === "completed") {
    rows.push({
      id: `hist_${visit.id}_3`,
      appointmentId: visit.id,
      at: plus(start, 5),
      action: "Atendimento concluído",
      detail: "Cliente saiu com o set pronto.",
    });
  }
  if (visit.status === "cancelled") {
    rows.push({
      id: `hist_${visit.id}_2`,
      appointmentId: visit.id,
      at: plus(start, -24 * 60),
      action: "Cancelado",
      detail: "A cliente avisou antes. O sinal pode ser reaproveitado.",
    });
  }
  if (visit.status === "no_show") {
    rows.push({
      id: `hist_${visit.id}_2`,
      appointmentId: visit.id,
      at: plus(start, 20),
      action: "Não compareceu",
      detail: "O horário passou e a cliente não chegou.",
    });
  }
  if (visit.status === "expired") {
    rows.push({
      id: `hist_${visit.id}_2`,
      appointmentId: visit.id,
      at: plus(created, 20),
      action: "Pix expirado",
      detail: "O sinal não foi pago dentro do prazo.",
    });
  }
  return rows;
}

async function main() {
  const db = getDb();
  const now = new Date();

  await db
    .insert(serviceOptions)
    .values([
      {
        id: REMOVAL,
        name: "Remoção",
        description: "Tirar o gel com cuidado antes do serviço.",
        priceAdjustment: 60,
        durationAdjustmentMinutes: 30,
        active: true,
        appliesToAllServices: false,
      },
      {
        id: REMOVAL_NAIL,
        name: "Remoção para aplicação",
        description: "R$ 20 por unha, quando só algumas precisam sair.",
        priceAdjustment: 20,
        durationAdjustmentMinutes: 10,
        active: true,
        appliesToAllServices: false,
      },
      {
        id: REPAIR,
        name: "Recolocação de unha",
        description: "R$ 10 por unha quebrada.",
        priceAdjustment: 10,
        durationAdjustmentMinutes: 15,
        active: true,
        appliesToAllServices: true,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(serviceOptionServices)
    .values([
      { optionId: REMOVAL, serviceId: SERVICES.aplicacao.id },
      { optionId: REMOVAL, serviceId: SERVICES.banho.id },
      { optionId: REMOVAL, serviceId: SERVICES.manutencao.id },
      { optionId: REMOVAL_NAIL, serviceId: SERVICES.aplicacao.id },
      { optionId: REMOVAL_NAIL, serviceId: SERVICES.banho.id },
    ])
    .onConflictDoNothing();

  const appointmentRows = visits.map((visit) => {
    const service = SERVICES[visit.service];
    const extra = (visit.options ?? []).reduce((sum, id) => {
      if (id === LONG_NAILS) return sum + 20;
      if (id === REMOVAL) return sum + 60;
      if (id === REMOVAL_NAIL) return sum + 20;
      if (id === REPAIR) return sum + 10;
      return sum;
    }, 0);
    const total = visit.total ?? service.price + extra;
    const start = at(visit.day, visit.time);
    return {
      id: visit.id,
      code: visit.code,
      customerId: visit.customer,
      serviceId: service.id,
      startAt: start,
      endAt: plus(start, service.minutes),
      status: visit.status,
      totalPrice: total,
      depositAmount: visit.deposit ?? 40,
      notes: visit.notes ?? null,
      pixTxid: null,
      expiresAt: visit.status === "pending_payment" ? plus(now, 36 * 60) : null,
      createdAt: plus(start, -2 * 24 * 60),
      updatedAt: now,
    };
  });

  await db.insert(appointments).values(appointmentRows).onConflictDoNothing();

  const optionRows = visits.flatMap((visit) =>
    (visit.options ?? []).map((optionId) => ({ appointmentId: visit.id, optionId })),
  );
  if (optionRows.length) await db.insert(appointmentOptions).values(optionRows).onConflictDoNothing();

  const historyRows = visits.flatMap((visit) => historyFor(visit, at(visit.day, visit.time)));
  await db.insert(appointmentHistory).values(historyRows).onConflictDoNothing();

  await db
    .insert(blockedPeriods)
    .values([
      {
        id: "blk_mock_natal",
        startAt: at("2026-12-25", "00:00"),
        endAt: at("2026-12-26", "00:00"),
        reason: "Férias",
        notes: "Natal. O dia inteiro fica fechado.",
        allDay: true,
        recurrence: null,
        recurrenceUntil: null,
      },
      {
        id: "blk_mock_compromisso",
        startAt: at("2026-12-23", "15:00"),
        endAt: at("2026-12-23", "17:00"),
        reason: "Compromisso pessoal",
        notes: "Saída no meio da tarde.",
        allDay: false,
        recurrence: null,
        recurrenceUntil: null,
      },
      {
        id: "blk_mock_manutencao",
        startAt: at("2026-12-28", "09:00"),
        endAt: at("2026-12-28", "11:00"),
        reason: "Manutenção",
        notes: "Organização do estúdio.",
        allDay: false,
        recurrence: null,
        recurrenceUntil: null,
      },
      {
        id: "blk_mock_semana",
        startAt: at("2026-12-18", "18:00"),
        endAt: at("2026-12-18", "19:00"),
        reason: "Horário reservado externamente",
        notes: "Curso no fim do expediente, de segunda a sexta.",
        allDay: false,
        recurrence: "weekdays",
        recurrenceUntil: "2027-03-31",
      },
    ])
    .onConflictDoNothing();

  const counts = await db.execute(sql`
    select
      (select count(*)::int from appointments where id like 'apt_mock_%') as mock_appointments,
      (select count(*)::int from blocked_periods where id like 'blk_mock_%') as mock_blocks,
      (select count(*)::int from service_options where id like 'opt_mock_%') as mock_options,
      (select count(*)::int from appointments where (start_at at time zone 'America/Recife')::date = date '2026-12-18') as today_appointments
  `);
  console.log(JSON.stringify(counts.rows[0]));
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "seed failed";
  console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]"));
  process.exit(1);
});
