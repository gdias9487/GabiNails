const DURATION_MINUTES: Record<string, number> = {
  aplicacao: 150,
  banho: 90,
  esmaltacao: 60,
  "manutencao-gel": 120,
  "manutencao-banho": 90,
  art: 120,
};

export const PUBLIC_SERVICE_TITLES: Record<string, string> = {
  aplicacao: "Aplicação em gel",
  banho: "Banho de gel",
  esmaltacao: "Esmaltação em gel",
  "manutencao-gel": "Manutenção gel",
  "manutencao-banho": "Manutenção banho",
  art: "Nail art à mão livre",
};

export const PUBLIC_SLOTS = ["09:00", "10:30", "13:00", "14:30", "16:00"] as const;

export function bookingDurationMinutes(serviceId: string | string[] | null | undefined) {
  const ids = (Array.isArray(serviceId) ? serviceId : serviceId ? [serviceId] : []).filter(Boolean);
  if (ids.length === 0) return 90;
  return ids.reduce((sum, id) => sum + (DURATION_MINUTES[id] ?? 90), 0);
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
