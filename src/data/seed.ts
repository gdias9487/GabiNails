import { BRAND } from "@/lib/brand";
import type { StudioSettings } from "@/types";

export const DATA_VERSION = 4;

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
    days: [0, 1, 2, 3, 4, 5, 6],
  },
  bookingsClosed: false,
  closedBookingsMessage: "As reservas estão fechadas no momento.",
  cancellationPolicy:
    "O sinal não é devolvido. Com aviso de até 48 horas antes, ele pode ser reaproveitado.",
  whatsappMessage:
    "Olá! Gostaria de informações sobre agendamento na Gabi Barros Nails.",
};
