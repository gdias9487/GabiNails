import { serviceNameKey } from "@/lib/service-price";

const DURATION_MINUTES: Record<string, number> = {
  aplicacao: 150,
  banho: 90,
  esmaltacao: 60,
  "manutencao-gel": 120,
  "manutencao-banho": 90,
  art: 120,
};

export const SERVICES_WITH_ART = new Set(["aplicacao", "manutencao-gel"]);

export const ART_LEVELS = [
  { id: "delicada", title: "Nível 1 · delicada", detail: "Um detalhe ou um desenho simples.", price: 150, minutes: 120 },
  { id: "elaborada", title: "Nível 2 · elaborada", detail: "Mais camadas, desenho e acabamento.", price: 220, minutes: 120 },
  { id: "detalhada", title: "Nível 3 · detalhada", detail: "Arte minuciosa, pedrarias, pingentes ou adereços.", price: 300, minutes: 120 },
] as const;

export const ART_LEVEL_LABELS = new Set<string>(ART_LEVELS.map((level) => level.title));

export function serviceTakesArt(name: string) {
  const key = serviceNameKey(name);
  return key.includes("aplicacao") || key.includes("alongamento");
}

export const PUBLIC_SLOTS = ["09:00", "10:30", "13:00", "14:30", "16:00"] as const;

export function bookingDurationMinutes(serviceId: string | null | undefined, withArt = false) {
  const base = serviceId ? (DURATION_MINUTES[serviceId] ?? 90) : 90;
  if (withArt && serviceId && serviceId !== "art" && SERVICES_WITH_ART.has(serviceId)) {
    return base + DURATION_MINUTES.art;
  }
  return base;
}

export function isPublicSlot(time: string) {
  return (PUBLIC_SLOTS as readonly string[]).includes(time);
}

export function recifeDateTime(date: string, time: string) {
  return `${date}T${time}:00-03:00`;
}

export function addMinutesRecife(startAt: string, minutes: number) {
  const end = new Date(new Date(startAt).getTime() + minutes * 60_000);
  const shifted = new Date(end.getTime() - 3 * 60 * 60 * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:00-03:00`;
}

export function depositCalendarEvent(input: {
  name: string;
  serviceLabel: string;
  levelLabel: string;
  lines: string[];
  note: string;
  phone: string;
  email: string;
  total: number;
  deposit: number;
  startAt: string;
  endAt: string;
}) {
  const service = [input.serviceLabel.trim(), input.levelLabel.trim()].filter(Boolean).join(" · ");
  return {
    summary: `${input.name.trim()} · ${service || "Atendimento"}`,
    description: [
      `Sinal confirmado: R$ ${input.deposit}`,
      service ? `Serviço: ${service}` : "",
      ...input.lines.map((line) => line.trim()).filter(Boolean),
      `Total do serviço: R$ ${input.total}`,
      `Restante no dia: R$ ${Math.max(0, input.total - input.deposit)}`,
      `WhatsApp: ${input.phone.trim()}`,
      input.email.trim() ? `E-mail: ${input.email.trim()}` : "",
      input.note.trim() ? `Observação: ${input.note.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    startAt: input.startAt,
    endAt: input.endAt,
  };
}
