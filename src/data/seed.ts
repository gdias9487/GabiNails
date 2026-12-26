import {
  addDays,
  addMinutes,
  setHours,
  setMinutes,
  setSeconds,
  setMilliseconds,
  startOfDay,
} from "date-fns";
import { BRAND } from "@/lib/brand";
import type {
  AppData,
  Appointment,
  BlockedPeriod,
  Customer,
  Service,
  ServiceCategory,
  ServiceOption,
  StudioSettings,
} from "@/types";

export const DATA_VERSION = 4;

function at(dayOffset: number, hours: number, minutes = 0): Date {
  const base = startOfDay(addDays(new Date(), dayOffset));
  return setMilliseconds(setSeconds(setMinutes(setHours(base, hours), minutes), 0), 0);
}

function iso(dayOffset: number, hours: number, minutes = 0): string {
  return at(dayOffset, hours, minutes).toISOString();
}

export const defaultSettings: StudioSettings = {
  businessName: BRAND.businessName,
  professionalName: BRAND.professionalName,
  phone: BRAND.phone,
  email: BRAND.email,
  address: BRAND.address,
  addressComplement: BRAND.addressComplement,
  depositAmount: BRAND.depositDefault,
  availableDaysAhead: 14,
  minAdvanceHours: 2,
  slotIntervalMinutes: 30,
  schedule: [
    { dayOfWeek: 0, open: false, openTime: "09:00", closeTime: "18:00" },
    { dayOfWeek: 1, open: true, openTime: "09:00", closeTime: "18:00" },
    { dayOfWeek: 2, open: true, openTime: "09:00", closeTime: "18:00" },
    { dayOfWeek: 3, open: true, openTime: "09:00", closeTime: "18:00" },
    { dayOfWeek: 4, open: true, openTime: "09:00", closeTime: "18:00" },
    { dayOfWeek: 5, open: true, openTime: "09:00", closeTime: "18:00" },
    { dayOfWeek: 6, open: true, openTime: "09:00", closeTime: "14:00" },
  ],
  lunchBreak: {
    enabled: true,
    startTime: "12:00",
    endTime: "13:00",
  },
  cancellationPolicy:
    "O sinal não é devolvido. Com aviso de até 48 horas antes, ele pode ser reaproveitado.",
  whatsappMessage:
    "Olá! Gostaria de informações sobre agendamento na Gabi Barros Nails.",
};

export const seedCategories: ServiceCategory[] = [
  { id: "cat_gel", name: "Gel", sortOrder: 0 },
  { id: "cat_manutencao", name: "Manutenção", sortOrder: 1 },
  { id: "cat_nail_art", name: "Nail art", sortOrder: 2 },
];

export const seedServices: Service[] = [
  {
    id: "svc_esmaltação",
    name: "Esmaltação comum",
    description: "Preparação das unhas e esmaltação tradicional com acabamento impecável.",
    price: 35,
    durationMinutes: 45,
    categoryId: "cat_gel",
    active: true,
  },
  {
    id: "svc_banho_gel",
    name: "Banho de gel",
    description: "Fortalecimento com banho de gel para unhas naturais mais resistentes.",
    price: 80,
    durationMinutes: 90,
    categoryId: "cat_gel",
    active: true,
  },
  {
    id: "svc_aplicacao_gel",
    name: "Aplicação em gel",
    description: "Extensão e alongamento em gel com modelagem personalizada.",
    price: 150,
    durationMinutes: 150,
    categoryId: "cat_gel",
    active: true,
  },
  {
    id: "svc_manutencao_gel",
    name: "Manutenção de gel",
    description: "Manutenção completa do alongamento em gel, incluindo lixamento e retoques.",
    price: 100,
    durationMinutes: 120,
    categoryId: "cat_manutencao",
    active: true,
  },
  {
    id: "svc_remocao",
    name: "Remoção",
    description: "Remoção segura de gel ou procedimentos anteriores.",
    price: 30,
    durationMinutes: 30,
    active: true,
  },
];

export const seedOptions: ServiceOption[] = [
  {
    id: "opt_unhas_longas",
    name: "Unhas longas",
    description: "Comprimento extra no alongamento ou manutenção.",
    priceAdjustment: 20,
    durationAdjustmentMinutes: 30,
    active: true,
    serviceIds: ["svc_aplicacao_gel", "svc_manutencao_gel", "svc_banho_gel"],
  },
  {
    id: "opt_nail_art_simples",
    name: "Nail art simples",
    description: "Detalhes delicados, francesinha ou desenho básico.",
    priceAdjustment: 15,
    durationAdjustmentMinutes: 20,
    active: true,
    serviceIds: [],
  },
  {
    id: "opt_nail_art_detalhada",
    name: "Nail art detalhada",
    description: "Arte elaborada com mais camadas e precisão.",
    priceAdjustment: 35,
    durationAdjustmentMinutes: 45,
    active: true,
    serviceIds: [],
  },
  {
    id: "opt_remocao_anterior",
    name: "Remoção de procedimento anterior",
    description: "Remoção completa antes do novo atendimento.",
    priceAdjustment: 25,
    durationAdjustmentMinutes: 30,
    active: true,
    serviceIds: ["svc_banho_gel", "svc_aplicacao_gel", "svc_manutencao_gel", "svc_esmaltação"],
  },
  {
    id: "opt_reparo",
    name: "Reparo de unha",
    description: "Reparo de uma ou mais unhas quebradas.",
    priceAdjustment: 10,
    durationAdjustmentMinutes: 15,
    active: true,
    serviceIds: [],
  },
];

export const seedCustomers: Customer[] = [
  {
    id: "cus_ana",
    name: "Ana Clara Mendes",
    phone: "81991234567",
    email: "ana.clara@email.com",
    createdAt: iso(-30, 10),
  },
  {
    id: "cus_beatriz",
    name: "Beatriz Oliveira",
    phone: "81992345678",
    email: "bia.oliveira@email.com",
    createdAt: iso(-28, 11),
  },
  {
    id: "cus_camila",
    name: "Camila Ferreira",
    phone: "81993456789",
    createdAt: iso(-25, 9),
  },
  {
    id: "cus_daniela",
    name: "Daniela Souza",
    phone: "81994567890",
    email: "dani.souza@email.com",
    createdAt: iso(-20, 14),
  },
  {
    id: "cus_elena",
    name: "Elena Martins",
    phone: "81995678901",
    email: "elena.m@email.com",
    createdAt: iso(-18, 16),
  },
  {
    id: "cus_fernanda",
    name: "Fernanda Lima",
    phone: "81996789012",
    createdAt: iso(-15, 10),
  },
  {
    id: "cus_gabriela",
    name: "Gabriela Rocha",
    phone: "81997890123",
    email: "gabi.rocha@email.com",
    createdAt: iso(-12, 11),
  },
  {
    id: "cus_helena",
    name: "Helena Costa",
    phone: "81998901234",
    email: "helena.costa@email.com",
    createdAt: iso(-10, 15),
  },
  {
    id: "cus_isabela",
    name: "Isabela Nunes",
    phone: "81990011223",
    createdAt: iso(-8, 9),
  },
];

function apt(
  partial: Omit<Appointment, "history" | "updatedAt" | "createdAt"> & {
    createdAt?: string;
    history?: Appointment["history"];
  }
): Appointment {
  const createdAt = partial.createdAt ?? iso(-2, 10);
  return {
    ...partial,
    createdAt,
    updatedAt: createdAt,
    history: partial.history ?? [
      {
        id: `hist_${partial.id}_1`,
        at: createdAt,
        action: "Criado",
        detail: "Agendamento criado no sistema",
      },
    ],
  };
}

/** Relative mock appointments so the prototype always looks populated */
export function buildSeedAppointments(): Appointment[] {
  const today10 = at(0, 10);
  const today1130 = addMinutes(today10, 90);
  const today14 = at(0, 14);
  const today16 = addMinutes(today14, 120);
  const tomorrow9 = at(1, 9);
  const tomorrow10 = addMinutes(tomorrow9, 60);
  const tomorrow1330 = at(1, 13, 30);
  const tomorrow1630 = addMinutes(tomorrow1330, 180);

  return [
    // Occupied slots requested in the brief
    apt({
      id: "apt_today_morning",
      code: "BN-100101",
      customerId: "cus_ana",
      serviceId: "svc_banho_gel",
      optionIds: [],
      startAt: today10.toISOString(),
      endAt: today1130.toISOString(),
      status: "confirmed",
      totalPrice: 80,
      depositAmount: 40,
      notes: "Prefere tons nude",
    }),
    apt({
      id: "apt_today_afternoon",
      code: "BN-100102",
      customerId: "cus_beatriz",
      serviceId: "svc_manutencao_gel",
      optionIds: ["opt_nail_art_simples"],
      startAt: today14.toISOString(),
      endAt: today16.toISOString(),
      status: "confirmed",
      totalPrice: 115,
      depositAmount: 40,
    }),
    apt({
      id: "apt_tomorrow_morning",
      code: "BN-100103",
      customerId: "cus_camila",
      serviceId: "svc_esmaltação",
      optionIds: ["opt_reparo"],
      startAt: tomorrow9.toISOString(),
      endAt: tomorrow10.toISOString(),
      status: "confirmed",
      totalPrice: 45,
      depositAmount: 40,
    }),
    apt({
      id: "apt_tomorrow_long",
      code: "BN-100104",
      customerId: "cus_daniela",
      serviceId: "svc_aplicacao_gel",
      optionIds: ["opt_unhas_longas"],
      startAt: tomorrow1330.toISOString(),
      endAt: tomorrow1630.toISOString(),
      status: "confirmed",
      totalPrice: 170,
      depositAmount: 40,
      notes: "Primeira aplicação",
    }),
    // More variety
    apt({
      id: "apt_today_pending",
      code: "BN-100105",
      customerId: "cus_elena",
      serviceId: "svc_remocao",
      optionIds: [],
      startAt: at(0, 16, 30).toISOString(),
      endAt: at(0, 17).toISOString(),
      status: "pending_payment",
      totalPrice: 30,
      depositAmount: 30,
      expiresAt: addMinutes(new Date(), 25).toISOString(),
    }),
    apt({
      id: "apt_day2",
      code: "BN-100106",
      customerId: "cus_fernanda",
      serviceId: "svc_banho_gel",
      optionIds: ["opt_nail_art_detalhada"],
      startAt: at(2, 10).toISOString(),
      endAt: at(2, 12, 45).toISOString(),
      status: "confirmed",
      totalPrice: 115,
      depositAmount: 40,
    }),
    apt({
      id: "apt_day2_pm",
      code: "BN-100107",
      customerId: "cus_gabriela",
      serviceId: "svc_manutencao_gel",
      optionIds: [],
      startAt: at(2, 14).toISOString(),
      endAt: at(2, 16).toISOString(),
      status: "confirmed",
      totalPrice: 100,
      depositAmount: 40,
    }),
    apt({
      id: "apt_day3",
      code: "BN-100108",
      customerId: "cus_helena",
      serviceId: "svc_esmaltação",
      optionIds: ["opt_nail_art_simples"],
      startAt: at(3, 11).toISOString(),
      endAt: at(3, 12, 5).toISOString(),
      status: "confirmed",
      totalPrice: 50,
      depositAmount: 40,
    }),
    apt({
      id: "apt_past_completed",
      code: "BN-100109",
      customerId: "cus_isabela",
      serviceId: "svc_banho_gel",
      optionIds: [],
      startAt: at(-1, 10).toISOString(),
      endAt: at(-1, 11, 30).toISOString(),
      status: "completed",
      totalPrice: 80,
      depositAmount: 40,
      createdAt: iso(-5, 9),
    }),
    apt({
      id: "apt_past_noshow",
      code: "BN-100110",
      customerId: "cus_ana",
      serviceId: "svc_esmaltação",
      optionIds: [],
      startAt: at(-2, 15).toISOString(),
      endAt: at(-2, 15, 45).toISOString(),
      status: "no_show",
      totalPrice: 35,
      depositAmount: 35,
      createdAt: iso(-4, 10),
    }),
    apt({
      id: "apt_cancelled",
      code: "BN-100111",
      customerId: "cus_beatriz",
      serviceId: "svc_aplicacao_gel",
      optionIds: [],
      startAt: at(4, 9).toISOString(),
      endAt: at(4, 11, 30).toISOString(),
      status: "cancelled",
      totalPrice: 150,
      depositAmount: 40,
      createdAt: iso(-1, 12),
    }),
    apt({
      id: "apt_day5",
      code: "BN-100112",
      customerId: "cus_camila",
      serviceId: "svc_manutencao_gel",
      optionIds: ["opt_reparo", "opt_nail_art_simples"],
      startAt: at(5, 9, 30).toISOString(),
      endAt: at(5, 12, 5).toISOString(),
      status: "confirmed",
      totalPrice: 125,
      depositAmount: 40,
    }),
    apt({
      id: "apt_saturday",
      code: "BN-100113",
      customerId: "cus_daniela",
      serviceId: "svc_esmaltação",
      optionIds: [],
      startAt: (() => {
        // Find next Saturday within 14 days
        for (let i = 0; i < 14; i++) {
          const d = at(i, 10);
          if (d.getDay() === 6) return d.toISOString();
        }
        return at(6, 10).toISOString();
      })(),
      endAt: (() => {
        for (let i = 0; i < 14; i++) {
          const d = at(i, 10, 45);
          if (at(i, 10).getDay() === 6) return d.toISOString();
        }
        return at(6, 10, 45).toISOString();
      })(),
      status: "confirmed",
      totalPrice: 35,
      depositAmount: 35,
    }),
  ];
}

export function buildSeedBlockedPeriods(): BlockedPeriod[] {
  return [
    {
      id: "blk_lunch_note",
      startAt: at(3, 12).toISOString(),
      endAt: at(3, 13).toISOString(),
      reason: "Horário de almoço",
      notes: "Intervalo padrão reforçado",
    },
    {
      id: "blk_personal",
      startAt: at(4, 15).toISOString(),
      endAt: at(4, 18).toISOString(),
      reason: "Compromisso pessoal",
    },
    {
      id: "blk_maintenance",
      startAt: at(6, 9).toISOString(),
      endAt: at(6, 11).toISOString(),
      reason: "Manutenção",
      notes: "Reorganização do studio",
    },
  ];
}

export function createSeedData(): AppData {
  return {
    version: DATA_VERSION,
    categories: seedCategories,
    services: seedServices,
    options: seedOptions,
    customers: seedCustomers,
    appointments: buildSeedAppointments(),
    blockedPeriods: buildSeedBlockedPeriods(),
    settings: defaultSettings,
    initializedAt: new Date().toISOString(),
  };
}
