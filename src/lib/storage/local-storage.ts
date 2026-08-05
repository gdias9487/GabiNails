const STORAGE_KEY = "bella_nails_app_data_v1";
const SESSION_KEY = "bella_nails_admin_session";
const BOOKING_DRAFT_KEY = "bella_nails_booking_draft";

export const storageKeys = {
  appData: STORAGE_KEY,
  session: SESSION_KEY,
  bookingDraft: BOOKING_DRAFT_KEY,
} as const;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export const localStore = {
  get<T>(key: string): T | null {
    if (!isBrowser()) return null;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  set<T>(key: string, value: T): void {
    if (!isBrowser()) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  },

  remove(key: string): void {
    if (!isBrowser()) return;
    window.localStorage.removeItem(key);
  },

  clearApp(): void {
    if (!isBrowser()) return;
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(BOOKING_DRAFT_KEY);
  },
};
