import { JWT } from "google-auth-library";
import { googleRRule } from "@/lib/recurrence";
import type { BlockedPeriod } from "@/types";

const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const TIMEZONE = "America/Recife";

export function googleCalendarConfigured() {
  return Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY &&
      process.env.GOOGLE_CALENDAR_ID,
  );
}

export function calendarEventBody(
  block: Pick<BlockedPeriod, "reason" | "notes" | "startAt" | "endAt" | "recurrence" | "allDay">,
) {
  const rule = googleRRule(block);
  const when = block.allDay
    ? {
        start: { date: recifeDateKey(block.startAt) },
        end: { date: recifeDateKey(block.endAt) },
      }
    : {
        start: { dateTime: block.startAt, timeZone: TIMEZONE },
        end: { dateTime: block.endAt, timeZone: TIMEZONE },
      };
  return {
    summary: block.reason,
    description: block.notes?.trim() || "Bloqueio criado no painel da Gabi.",
    ...when,
    ...(rule ? { recurrence: [rule] } : {}),
  };
}

function recifeDateKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function calendarClient() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !key || !process.env.GOOGLE_CALENDAR_ID) {
    throw new Error("Google Agenda ainda não foi configurado.");
  }
  return new JWT({ email, key, scopes: [SCOPE] });
}

async function calendarFetch(path: string, init: RequestInit) {
  const auth = calendarClient();
  const token = await auth.getAccessToken();
  if (!token.token) throw new Error("Google Agenda não autorizou a conta de serviço.");
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID!);
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token.token}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  return response;
}

export async function createCalendarEvent(input: {
  summary: string;
  description: string;
  startAt: string;
  endAt: string;
}): Promise<string | null> {
  if (!googleCalendarConfigured()) return null;
  const response = await calendarFetch("/events", {
    method: "POST",
    body: JSON.stringify({
      summary: input.summary,
      description: input.description,
      start: { dateTime: input.startAt, timeZone: TIMEZONE },
      end: { dateTime: input.endAt, timeZone: TIMEZONE },
    }),
  });
  if (!response.ok) {
    throw new Error(`Google Agenda recusou o agendamento (${response.status}).`);
  }
  const data = (await response.json()) as { id?: string };
  if (!data.id) throw new Error("Google Agenda não devolveu o evento.");
  return data.id;
}

export async function upsertCalendarBlock(block: BlockedPeriod, existingEventId?: string | null): Promise<string | null> {
  if (!googleCalendarConfigured()) return null;
  const body = JSON.stringify(calendarEventBody(block));
  const response = existingEventId
    ? await calendarFetch(`/events/${encodeURIComponent(existingEventId)}`, { method: "PUT", body })
    : await calendarFetch("/events", { method: "POST", body });

  if (existingEventId && (response.status === 404 || response.status === 410)) {
    return upsertCalendarBlock(block, null);
  }
  if (!response.ok) {
    throw new Error(`Google Agenda recusou o bloqueio (${response.status}).`);
  }
  const data = (await response.json()) as { id?: string };
  if (!data.id) throw new Error("Google Agenda não devolveu o evento.");
  return data.id;
}

export async function deleteCalendarBlock(eventId: string) {
  if (!googleCalendarConfigured() || !eventId) return;
  const response = await calendarFetch(`/events/${encodeURIComponent(eventId)}`, { method: "DELETE" });
  if (response.status === 204 || response.status === 404 || response.status === 410) return;
  throw new Error(`Google Agenda recusou a exclusão (${response.status}).`);
}
