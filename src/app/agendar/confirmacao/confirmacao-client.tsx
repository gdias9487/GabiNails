"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, parseISO } from "date-fns";
import { CalendarPlus, CheckCircle2, Home, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui-states";
import { useAppData } from "@/hooks/use-app-data";
import {
  formatCurrency,
  formatDateLong,
  formatTime,
} from "@/lib/formatters";
import { whatsappUrl } from "@/lib/utils";
import type { Appointment } from "@/types";

function buildIcs(apt: Appointment, serviceName: string, customerName: string) {
  const start = parseISO(apt.startAt);
  const end = parseISO(apt.endAt);
  const fmt = (d: Date) => format(d, "yyyyMMdd'T'HHmmss");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gabi Barros Nails//PT",
    "BEGIN:VEVENT",
    `UID:${apt.id}@gabibarrosnails`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${serviceName} — Gabi Barros Nails`,
    `DESCRIPTION:Agendamento ${apt.code} para ${customerName}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export default function ConfirmacaoClient() {
  const params = useSearchParams();
  const id = params.get("id");
  const data = useAppData();

  const apt = useMemo(
    () => (id ? data.appointments.find((a) => a.id === id) ?? null : null),
    [id, data.appointments]
  );
  const customer = useMemo(
    () =>
      apt ? data.customers.find((c) => c.id === apt.customerId) ?? null : null,
    [apt, data.customers]
  );
  const service = useMemo(
    () =>
      apt ? data.services.find((s) => s.id === apt.serviceId) ?? null : null,
    [apt, data.services]
  );

  const quote = Boolean(service?.priceOnRequest && apt && apt.totalPrice <= 0);
  const remaining = apt ? Math.max(0, apt.totalPrice - apt.depositAmount) : 0;

  const downloadIcs = () => {
    if (!apt || !service || !customer) return;
    const blob = new Blob([buildIcs(apt, service.name, customer.name)], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${apt.code}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data.services.length && id) {
    return (
      <div className="bg-atmosphere flex min-h-screen items-center justify-center">
        <p className="text-sm text-[var(--color-muted-foreground)]">Carregando...</p>
      </div>
    );
  }

  if (!apt || !customer || !service) {
    return (
      <div className="bg-atmosphere min-h-screen px-4 py-16">
        <ErrorState
          title="Agendamento não encontrado"
          description="O link pode ter expirado ou o código é inválido."
        />
        <div className="mt-6 text-center">
          <Button asChild>
            <Link href="/">Voltar ao início</Link>
          </Button>
        </div>
      </div>
    );
  }

  const settings = data.settings;
  const msg = `Olá! Meu agendamento ${apt.code} está confirmado para ${formatDateLong(apt.startAt)} às ${formatTime(apt.startAt)} — ${service.name}.`;

  return (
    <div className="bg-atmosphere flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md animate-fade-up rounded-3xl border border-[var(--color-border)] bg-[#F8E5D7] p-8 text-center shadow-[0_16px_48px_rgba(42,36,34,0.08)]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F8E5D7] text-[#30150E]">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-medium">
          Agendamento confirmado!
        </h1>
        <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">
          Código{" "}
          <span className="font-mono font-semibold text-[var(--color-foreground)]">
            {apt.code}
          </span>
        </p>

        <dl className="mt-8 space-y-3 text-left text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-muted-foreground)]">Data</dt>
            <dd className="font-medium capitalize">{formatDateLong(apt.startAt)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-muted-foreground)]">Horário</dt>
            <dd className="font-medium">
              {formatTime(apt.startAt)} – {formatTime(apt.endAt)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-muted-foreground)]">Serviço</dt>
            <dd className="font-medium">{service.name}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-muted-foreground)]">Valor pago (sinal)</dt>
            <dd className="font-medium text-[var(--color-primary)]">
              {formatCurrency(apt.depositAmount)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-muted-foreground)]">Restante</dt>
            <dd className="font-medium">{quote ? "A combinar" : formatCurrency(remaining)}</dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-col gap-2">
          <Button onClick={downloadIcs}>
            <CalendarPlus className="h-4 w-4" />
            Adicionar ao calendário
          </Button>
          <Button asChild variant="outline">
            <a
              href={whatsappUrl(settings.phone, msg)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="h-4 w-4" />
              Abrir WhatsApp
            </a>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/">
              <Home className="h-4 w-4" />
              Voltar ao início
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
