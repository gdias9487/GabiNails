"use client";

import Image from "next/image";
import Link from "next/link";
import {
  CalendarHeart,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { formatCurrency, formatDuration } from "@/lib/formatters";
import { whatsappUrl } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

const DAY_NAMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function HomePage() {
  const { settings, services } = useAppData();
  const activeServices = services.filter((s) => s.active);
  const wa = whatsappUrl(
    settings.phone || BRAND.whatsapp,
    settings.whatsappMessage
  );
  const businessName = settings.businessName || BRAND.businessName;

  return (
    <div className="bg-atmosphere min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)]/70 bg-[var(--color-background)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link
            href="/"
            className="font-display max-w-[60%] truncate text-lg font-semibold tracking-tight text-[var(--color-foreground)] sm:max-w-none sm:text-xl"
          >
            {businessName}
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <a href="#servicos">Serviços</a>
            </Button>
            <Button asChild size="sm">
              <Link href="/agendar">Agendar</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero — full-bleed image + brand */}
      <section className="relative isolate min-h-[85svh] overflow-hidden sm:min-h-[88vh]">
        <Image
          src="/hero-nails.png"
          alt="Nail art em stiletto com flores 3D — Gabi Barros Nails"
          fill
          priority
          sizes="100vw"
          className="animate-hero-zoom object-cover object-[center_28%] sm:object-center"
        />
        {/* Soft gradients for text contrast — no badges/overlays */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1a1210]/90 via-[#1a1210]/35 to-[#1a1210]/45"
          aria-hidden
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#1a1210]/55 via-transparent to-transparent max-sm:from-[#1a1210]/25"
          aria-hidden
        />

        <div className="relative z-10 mx-auto flex min-h-[85svh] w-full max-w-5xl flex-col justify-end px-4 pb-14 pt-28 text-white sm:min-h-[88vh] sm:pb-20">
          <p className="animate-fade-up font-display text-4xl font-medium leading-[1.05] tracking-tight break-words drop-shadow-[0_2px_24px_rgba(0,0,0,0.45)] sm:text-6xl md:text-7xl">
            {businessName}
          </p>
          <p className="animate-fade-up animate-delay-1 mt-4 max-w-md text-base font-light leading-relaxed text-white/90 sm:mt-5 sm:text-lg">
            {BRAND.tagline}. Agende online em poucos passos e reserve seu horário com sinal.
          </p>
          <div className="animate-fade-up animate-delay-2 mt-8 flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button
              asChild
              size="lg"
              className="w-full bg-white text-[var(--color-foreground)] shadow-lg hover:bg-white/90 sm:w-auto"
            >
              <Link href="/agendar">
                <CalendarHeart className="h-5 w-5" />
                Agendar horário
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="w-full border-white/50 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 sm:w-auto"
            >
              <a href={wa} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-5 w-5" />
                WhatsApp
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="servicos" className="mx-auto max-w-5xl px-4 py-20">
        <div className="mb-10 max-w-lg">
          <h2 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Serviços
          </h2>
          <p className="mt-2 text-[var(--color-muted-foreground)]">
            Escolha o cuidado ideal para suas unhas. Duração e valores estimados.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(activeServices.length ? activeServices : []).map((service, i) => (
            <article
              key={service.id}
              className="animate-fade-up rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[0_8px_30px_rgba(42,36,34,0.05)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_36px_rgba(42,36,34,0.08)]"
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-xl font-medium">{service.name}</h3>
                <span className="shrink-0 text-sm font-semibold text-[var(--color-primary)]">
                  {formatCurrency(service.price)}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
                {service.description}
              </p>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-[var(--color-muted-foreground)]">
                <Clock className="h-3.5 w-3.5" />
                {formatDuration(service.durationMinutes)}
              </p>
            </article>
          ))}
          {!activeServices.length && (
            <p className="col-span-full text-sm text-[var(--color-muted-foreground)]">
              Carregando serviços...
            </p>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-[var(--color-border)] bg-white/60 py-20">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Como funciona
          </h2>
          <p className="mt-2 max-w-md text-[var(--color-muted-foreground)]">
            Agendamento simples, transparente e sem filas de mensagens.
          </p>
          <ol className="mt-10 grid gap-6 sm:grid-cols-3">
            {[
              {
                icon: Sparkles,
                title: "Escolha o serviço",
                text: "Selecione o atendimento e personalize com adicionais.",
              },
              {
                icon: CalendarHeart,
                title: "Reserve o horário",
                text: "Veja apenas horários realmente disponíveis na agenda.",
              },
              {
                icon: Wallet,
                title: "Pague o sinal",
                text: `Confirme com Pix do sinal de ${formatCurrency(settings.depositAmount)} e pronto.`,
              },
            ].map((step, i) => (
              <li key={step.title} className="relative pl-2">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-primary)]">
                  <step.icon className="h-5 w-5" />
                </div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--color-primary)]">
                  Passo {i + 1}
                </p>
                <h3 className="mt-1 font-display text-xl font-medium">{step.title}</h3>
                <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Deposit & policy */}
      <section className="mx-auto max-w-5xl px-4 py-20">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-primary)]">
              <Wallet className="h-5 w-5" />
            </div>
            <h2 className="font-display text-2xl font-medium">Sinal de reserva</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
              Para garantir o horário, cobramos um sinal de{" "}
              <strong className="text-[var(--color-foreground)]">
                {formatCurrency(settings.depositAmount)}
              </strong>{" "}
              via Pix. O valor restante é pago no atendimento. Se o serviço custar menos
              que o sinal, o sinal fica limitado ao valor total.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-primary)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="font-display text-2xl font-medium">Cancelamento</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
              {settings.cancellationPolicy}
            </p>
          </div>
        </div>
      </section>

      {/* Location & hours */}
      <section className="border-t border-[var(--color-border)] bg-white/70 py-20">
        <div className="mx-auto grid max-w-5xl gap-10 px-4 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-medium">Visite o studio</h2>
            <p className="mt-4 flex items-start gap-2 text-sm text-[var(--color-muted-foreground)]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
              <span>
                {settings.address}
                {settings.addressComplement ? (
                  <>
                    <br />
                    {settings.addressComplement}
                  </>
                ) : null}
              </span>
            </p>
            <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">
              Atendimento com {settings.professionalName}
            </p>
            <Button asChild className="mt-6">
              <a href={wa} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" />
                Falar no WhatsApp
              </a>
            </Button>
          </div>
          <div>
            <h3 className="font-display text-2xl font-medium">Horários</h3>
            <ul className="mt-4 space-y-2">
              {settings.schedule.map((day) => (
                <li
                  key={day.dayOfWeek}
                  className="flex items-center justify-between rounded-xl bg-[var(--color-muted)]/60 px-4 py-2.5 text-sm"
                >
                  <span className="font-medium">{DAY_NAMES[day.dayOfWeek]}</span>
                  <span className="text-[var(--color-muted-foreground)]">
                    {day.open ? `${day.openTime} – ${day.closeTime}` : "Fechado"}
                  </span>
                </li>
              ))}
            </ul>
            {settings.lunchBreak.enabled && (
              <p className="mt-3 text-xs text-[var(--color-muted-foreground)]">
                Intervalo de almoço: {settings.lunchBreak.startTime} –{" "}
                {settings.lunchBreak.endTime}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-4 py-16 text-center">
        <h2 className="font-display text-3xl font-medium sm:text-4xl">
          Pronta para agendar?
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[var(--color-muted-foreground)]">
          Reserve seu horário em minutos e receba a confirmação na hora.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/agendar">Agendar horário</Link>
        </Button>
      </section>

      <footer className="border-t border-[var(--color-border)] py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 text-center text-sm text-[var(--color-muted-foreground)] sm:flex-row sm:text-left">
          <p>
            © {new Date().getFullYear()} {settings.businessName}. Todos os direitos reservados.
          </p>
          <Link href="/admin" className="hover:text-[var(--color-primary)]">
            Área da profissional
          </Link>
        </div>
      </footer>
    </div>
  );
}
