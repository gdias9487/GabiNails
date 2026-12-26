export const PIX_DRAFT_KEY = "gabi_nails_pix_draft";
export const PIX_TTL_MS = 15 * 60 * 1000;

export type PixDraftExtra = { on: boolean; qty: number };

export type PixDraft = {
  service: string | null;
  services?: string[];
  level: string | null;
  extras: Record<string, PixDraftExtra>;
  serviceLabel: string;
  levelLabel: string;
  lines: string[];
  total: number;
  deposit: number;
  quote?: boolean;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
  note: string;
  txid: string;
  expiresAt: number;
  paidAt: number | null;
};

export function readPixDraft(): PixDraft | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(PIX_DRAFT_KEY);
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as PixDraft;
    if (!draft || typeof draft.total !== "number" || !draft.txid) return null;
    if (typeof draft.deposit !== "number") draft.deposit = draft.total;
    return draft;
  } catch {
    return null;
  }
}

export function writePixDraft(draft: PixDraft) {
  sessionStorage.setItem(PIX_DRAFT_KEY, JSON.stringify(draft));
}

export function clearPixDraft() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(PIX_DRAFT_KEY);
}
