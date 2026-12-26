import { defaultSettings, DATA_VERSION } from "@/data/seed";
import { localStore, storageKeys } from "@/lib/storage/local-storage";
import {
  loadStudio,
  persistAppointment,
  persistBlockedPeriod,
  persistCategory,
  persistCustomer,
  persistOption,
  persistService,
  removeCategory,
  persistSettings,
  removeAppointment,
  removeBlockedPeriod,
  resetStudio,
} from "@/lib/repositories/studio-db";
import type {
  AdminSession,
  AppData,
  Appointment,
  BlockedPeriod,
  BookingDraft,
  Customer,
  Service,
  ServiceCategory,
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

let revision = 0;
let pullStarted = false;

function emptyData(): AppData {
  return {
    version: DATA_VERSION,
    categories: [],
    services: [],
    options: [],
    customers: [],
    appointments: [],
    blockedPeriods: [],
    settings: defaultSettings,
    initializedAt: "",
  };
}

function ensureData(): AppData {
  if (!memoryCache) memoryCache = emptyData();
  return memoryCache;
}

function persist(data: AppData) {
  memoryCache = data;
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

  async pullFromServer() {
    const ticket = ++revision;
    try {
      const data = await loadStudio();
      if (ticket !== revision) return;
      persist(data);
    } catch (error) {
      if (ticket === revision) pullStarted = false;
      throw error;
    }
  },

  startPull() {
    if (pullStarted) return;
    pullStarted = true;
    void this.pullFromServer().catch(() => {
      pullStarted = false;
    });
  },

  async resetToSeed(): Promise<AppData> {
    revision++;
    const seed = await resetStudio();
    persist(seed);
    return seed;
  },

  // Categories
  listCategories(): ServiceCategory[] {
    return [...ensureData().categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt"));
  },

  async saveCategory(category: ServiceCategory) {
    revision++;
    update((data) => {
      const idx = data.categories.findIndex((item) => item.id === category.id);
      if (idx >= 0) data.categories[idx] = category;
      else data.categories.push(category);
      return data;
    });
    await persistCategory(category);
  },

  async deleteCategory(id: string) {
    revision++;
    update((data) => {
      data.categories = data.categories.filter((item) => item.id !== id);
      for (const service of data.services) {
        if (service.categoryId === id) service.categoryId = null;
      }
      return data;
    });
    await removeCategory(id);
  },

  // Services
  listServices(activeOnly = false): Service[] {
    const services = ensureData().services;
    return activeOnly ? services.filter((s) => s.active) : services;
  },

  getService(id: string): Service | undefined {
    return ensureData().services.find((s) => s.id === id);
  },

  async saveService(service: Service) {
    revision++;
    update((data) => {
      const idx = data.services.findIndex((s) => s.id === service.id);
      if (idx >= 0) data.services[idx] = service;
      else data.services.push(service);
      return data;
    });
    await persistService(service);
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

  async saveOption(option: ServiceOption) {
    revision++;
    update((data) => {
      const idx = data.options.findIndex((o) => o.id === option.id);
      if (idx >= 0) data.options[idx] = option;
      else data.options.push(option);
      return data;
    });
    await persistOption(option);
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

  async upsertCustomer(input: {
    id?: string;
    name: string;
    phone: string;
    email?: string;
  }): Promise<Customer> {
    revision++;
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
    await persistCustomer(saved);
    return saved;
  },

  // Appointments
  listAppointments(): Appointment[] {
    return ensureData().appointments;
  },

  getAppointment(id: string): Appointment | undefined {
    return ensureData().appointments.find((a) => a.id === id);
  },

  async saveAppointment(appointment: Appointment) {
    revision++;
    update((data) => {
      const idx = data.appointments.findIndex((a) => a.id === appointment.id);
      if (idx >= 0) data.appointments[idx] = appointment;
      else data.appointments.push(appointment);
      return data;
    });
    await persistAppointment(appointment);
  },

  async createAppointment(
    input: Omit<Appointment, "id" | "code" | "createdAt" | "updatedAt" | "history"> & {
      historyAction?: string;
    }
  ): Promise<Appointment> {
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
    await this.saveAppointment(appointment);
    return appointment;
  },

  async updateAppointmentStatus(
    id: string,
    status: Appointment["status"],
    detail?: string
  ): Promise<Appointment | undefined> {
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
    await this.saveAppointment(updated);
    return updated;
  },

  async patchAppointment(
    id: string,
    patch: Partial<Appointment>,
    historyAction: string
  ): Promise<Appointment | undefined> {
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
    await this.saveAppointment(updated);
    return updated;
  },

  // Blocks
  listBlockedPeriods(): BlockedPeriod[] {
    return ensureData().blockedPeriods;
  },

  async saveBlockedPeriod(block: BlockedPeriod) {
    revision++;
    await persistBlockedPeriod(block);
    update((data) => {
      const idx = data.blockedPeriods.findIndex((b) => b.id === block.id);
      if (idx >= 0) data.blockedPeriods[idx] = block;
      else data.blockedPeriods.push(block);
      return data;
    });
  },

  async deleteBlockedPeriod(id: string) {
    revision++;
    await removeBlockedPeriod(id);
    update((data) => {
      data.blockedPeriods = data.blockedPeriods.filter((b) => b.id !== id);
      return data;
    });
  },

  async deleteAppointment(id: string) {
    revision++;
    await removeAppointment(id);
    update((data) => {
      data.appointments = data.appointments.filter((appointment) => appointment.id !== id);
      return data;
    });
  },

  // Settings
  getSettings(): StudioSettings {
    return ensureData().settings;
  },

  async saveSettings(settings: StudioSettings) {
    revision++;
    update((data) => {
      data.settings = settings;
      return data;
    });
    await persistSettings(settings);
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
