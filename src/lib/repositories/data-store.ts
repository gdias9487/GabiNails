import { createSeedData, DATA_VERSION } from "@/data/seed";
import { localStore, storageKeys } from "@/lib/storage/local-storage";
import type {
  AdminSession,
  AppData,
  Appointment,
  BlockedPeriod,
  BookingDraft,
  Customer,
  Service,
  ServiceOption,
  StudioSettings,
} from "@/types";
import { generateAppointmentCode, generateId } from "@/lib/utils";

type Listener = () => void;

let memoryCache: AppData | null = null;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => l());
}

function ensureData(): AppData {
  if (memoryCache) return memoryCache;
  const stored = localStore.get<AppData>(storageKeys.appData);
  if (stored && stored.version === DATA_VERSION) {
    memoryCache = stored;
    return stored;
  }
  const seed = createSeedData();
  memoryCache = seed;
  localStore.set(storageKeys.appData, seed);
  return seed;
}

function persist(data: AppData) {
  memoryCache = data;
  localStore.set(storageKeys.appData, data);
  notify();
}

function update(mutator: (data: AppData) => AppData) {
  const current = ensureData();
  const next = mutator(structuredClone(current));
  persist(next);
  return next;
}

export const dataStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  getSnapshot(): AppData {
    return ensureData();
  },

  resetToSeed(): AppData {
    const seed = createSeedData();
    persist(seed);
    return seed;
  },

  // Services
  listServices(activeOnly = false): Service[] {
    const services = ensureData().services;
    return activeOnly ? services.filter((s) => s.active) : services;
  },

  getService(id: string): Service | undefined {
    return ensureData().services.find((s) => s.id === id);
  },

  saveService(service: Service): void {
    update((data) => {
      const idx = data.services.findIndex((s) => s.id === service.id);
      if (idx >= 0) data.services[idx] = service;
      else data.services.push(service);
      return data;
    });
  },

  // Options
  listOptions(activeOnly = false): ServiceOption[] {
    const options = ensureData().options;
    return activeOnly ? options.filter((o) => o.active) : options;
  },

  getOptionsForService(serviceId: string, activeOnly = true): ServiceOption[] {
    return this.listOptions(activeOnly).filter(
      (o) => o.serviceIds.length === 0 || o.serviceIds.includes(serviceId)
    );
  },

  saveOption(option: ServiceOption): void {
    update((data) => {
      const idx = data.options.findIndex((o) => o.id === option.id);
      if (idx >= 0) data.options[idx] = option;
      else data.options.push(option);
      return data;
    });
  },

  // Customers
  listCustomers(): Customer[] {
    return ensureData().customers;
  },

  getCustomer(id: string): Customer | undefined {
    return ensureData().customers.find((c) => c.id === id);
  },

  findCustomerByPhone(phone: string): Customer | undefined {
    const digits = phone.replace(/\D/g, "");
    return ensureData().customers.find(
      (c) => c.phone.replace(/\D/g, "") === digits
    );
  },

  upsertCustomer(input: {
    id?: string;
    name: string;
    phone: string;
    email?: string;
  }): Customer {
    let saved!: Customer;
    update((data) => {
      const digits = input.phone.replace(/\D/g, "");
      const existing =
        (input.id && data.customers.find((c) => c.id === input.id)) ||
        data.customers.find((c) => c.phone.replace(/\D/g, "") === digits);

      if (existing) {
        existing.name = input.name;
        existing.phone = digits;
        existing.email = input.email || existing.email;
        saved = existing;
      } else {
        saved = {
          id: generateId("cus"),
          name: input.name,
          phone: digits,
          email: input.email,
          createdAt: new Date().toISOString(),
        };
        data.customers.push(saved);
      }
      return data;
    });
    return saved;
  },

  // Appointments
  listAppointments(): Appointment[] {
    return ensureData().appointments;
  },

  getAppointment(id: string): Appointment | undefined {
    return ensureData().appointments.find((a) => a.id === id);
  },

  saveAppointment(appointment: Appointment): void {
    update((data) => {
      const idx = data.appointments.findIndex((a) => a.id === appointment.id);
      if (idx >= 0) data.appointments[idx] = appointment;
      else data.appointments.push(appointment);
      return data;
    });
  },

  createAppointment(
    input: Omit<Appointment, "id" | "code" | "createdAt" | "updatedAt" | "history"> & {
      historyAction?: string;
    }
  ): Appointment {
    const now = new Date().toISOString();
    const appointment: Appointment = {
      ...input,
      id: generateId("apt"),
      code: generateAppointmentCode(),
      createdAt: now,
      updatedAt: now,
      history: [
        {
          id: generateId("hist"),
          at: now,
          action: input.historyAction ?? "Criado",
          detail: "Agendamento registrado",
        },
      ],
    };
    this.saveAppointment(appointment);
    return appointment;
  },

  updateAppointmentStatus(
    id: string,
    status: Appointment["status"],
    detail?: string
  ): Appointment | undefined {
    const apt = this.getAppointment(id);
    if (!apt) return undefined;
    const now = new Date().toISOString();
    const updated: Appointment = {
      ...apt,
      status,
      updatedAt: now,
      history: [
        ...apt.history,
        {
          id: generateId("hist"),
          at: now,
          action: `Status: ${status}`,
          detail,
        },
      ],
    };
    this.saveAppointment(updated);
    return updated;
  },

  patchAppointment(
    id: string,
    patch: Partial<Appointment>,
    historyAction: string
  ): Appointment | undefined {
    const apt = this.getAppointment(id);
    if (!apt) return undefined;
    const now = new Date().toISOString();
    const updated: Appointment = {
      ...apt,
      ...patch,
      id: apt.id,
      code: apt.code,
      createdAt: apt.createdAt,
      updatedAt: now,
      history: [
        ...apt.history,
        {
          id: generateId("hist"),
          at: now,
          action: historyAction,
        },
      ],
    };
    this.saveAppointment(updated);
    return updated;
  },

  // Blocks
  listBlockedPeriods(): BlockedPeriod[] {
    return ensureData().blockedPeriods;
  },

  saveBlockedPeriod(block: BlockedPeriod): void {
    update((data) => {
      const idx = data.blockedPeriods.findIndex((b) => b.id === block.id);
      if (idx >= 0) data.blockedPeriods[idx] = block;
      else data.blockedPeriods.push(block);
      return data;
    });
  },

  deleteBlockedPeriod(id: string): void {
    update((data) => {
      data.blockedPeriods = data.blockedPeriods.filter((b) => b.id !== id);
      return data;
    });
  },

  // Settings
  getSettings(): StudioSettings {
    return ensureData().settings;
  },

  saveSettings(settings: StudioSettings): void {
    update((data) => {
      data.settings = settings;
      return data;
    });
  },

  // Auth (fake)
  getSession(): AdminSession | null {
    return localStore.get<AdminSession>(storageKeys.session);
  },

  login(email: string, password: string): { ok: boolean; error?: string } {
    if (email === "admin@bellanails.com" && password === "123456") {
      localStore.set(storageKeys.session, {
        email,
        loggedInAt: new Date().toISOString(),
      } satisfies AdminSession);
      return { ok: true };
    }
    return { ok: false, error: "E-mail ou senha inválidos" };
  },

  logout(): void {
    localStore.remove(storageKeys.session);
  },

  // Booking draft
  getBookingDraft(): BookingDraft | null {
    return localStore.get<BookingDraft>(storageKeys.bookingDraft);
  },

  saveBookingDraft(draft: BookingDraft): void {
    localStore.set(storageKeys.bookingDraft, draft);
  },

  clearBookingDraft(): void {
    localStore.remove(storageKeys.bookingDraft);
  },
};
