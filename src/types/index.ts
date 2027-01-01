export type AppointmentStatus =
  | "pending_payment"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "expired"
  | "no_show";

export interface ServiceCategory {
  id: string;
  name: string;
  sortOrder: number;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Sem valor fixo: a Gabi combina o preço na hora do agendamento. */
  priceOnRequest?: boolean;
  durationMinutes: number;
  categoryId?: string | null;
  active: boolean;
}

export interface ServiceOption {
  id: string;
  name: string;
  description?: string;
  priceAdjustment: number;
  durationAdjustmentMinutes: number;
  active: boolean;
  /** Empty array means available for all services */
  serviceIds: string[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  createdAt: string;
}

export interface Appointment {
  id: string;
  code: string;
  customerId: string;
  serviceId: string;
  optionIds: string[];
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  totalPrice: number;
  depositAmount: number;
  notes?: string;
  googleEventId?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  history: AppointmentHistoryEntry[];
}

export interface AppointmentHistoryEntry {
  id: string;
  at: string;
  action: string;
  detail?: string;
}

export type BlockFrequency = "daily" | "weekly" | "weekdays";

export interface BlockedPeriod {
  id: string;
  startAt: string;
  endAt: string;
  reason: string;
  notes?: string;
  googleEventId?: string;
  /** Covers each occurrence from local midnight to the next midnight. */
  allDay?: boolean;
  /** Same local hours repeat. Without `until`, the series does not end. */
  recurrence?: {
    frequency: BlockFrequency;
    until?: string;
  };
}

export interface DayRange {
  startTime: string;
  endTime: string;
}

export interface DaySchedule {
  dayOfWeek: number; // 0 = Sunday
  open: boolean;
  openTime: string; // "09:00"
  closeTime: string; // "18:00"
  /** Faixas do dia. Sem isso, vale só a abertura e o fechamento. */
  ranges?: DayRange[];
}

export interface LunchBreak {
  enabled: boolean;
  startTime: string;
  endTime: string;
  /** Dias da semana em que o almoço vale. Sem isso, vale em todos. */
  days?: number[];
}

export interface StudioSettings {
  businessName: string;
  professionalName: string;
  phone: string;
  email: string;
  address: string;
  addressComplement?: string;
  depositAmount: number;
  availableDaysAhead: number;
  minAdvanceHours: number;
  slotIntervalMinutes: number;
  schedule: DaySchedule[];
  lunchBreak: LunchBreak;
  bookingsClosed: boolean;
  closedBookingsMessage: string;
  cancellationPolicy: string;
  whatsappMessage: string;
}

export interface AdminSession {
  email: string;
  loggedInAt: string;
}

export interface AppData {
  version: number;
  categories: ServiceCategory[];
  services: Service[];
  options: ServiceOption[];
  customers: Customer[];
  appointments: Appointment[];
  blockedPeriods: BlockedPeriod[];
  settings: StudioSettings;
  initializedAt: string;
}

export interface TimeSlot {
  start: Date;
  end: Date;
  label: string;
}

export type ArtLevel = "none" | "simple" | "detailed" | "premium";

export interface BookingDraft {
  serviceId: string | null;
  optionIds: string[];
  /** Complexidade da arte (escolha única) */
  artLevel: ArtLevel;
  /** Cliente informou unhas quebradas */
  hasBrokenNails: boolean;
  /** Quantidade de unhas quebradas (1–10) */
  brokenNailsCount: number;
  date: string | null;
  startAt: string | null;
  customer: {
    name: string;
    phone: string;
    email: string;
    notes: string;
    acceptedPolicy: boolean;
  };
  appointmentId?: string;
}
