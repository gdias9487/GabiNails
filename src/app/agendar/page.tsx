"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, addMinutes, format, parseISO, startOfDay } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { getAvailableSlots } from "@/lib/availability";
import {
  formatCurrency,
  formatDateLong,
  formatDuration,
  formatMonthShort,
  formatTime,
  formatWeekdayShort,
} from "@/lib/formatters";
import {
  calculateDeposit,
  calculateRemaining,
  cn,
  formatPhoneBR,
  generateId,
  onlyDigits,
} from "@/lib/utils";
import { customerFormSchema, type CustomerFormValues } from "@/schemas";
import type { BookingDraft } from "@/types";
import { LoadingState } from "@/components/ui-states";

const STEPS = [
  "Serviço",
  "Adicionais",
  "Horário",
  "Dados",
  "Revisão",
  "Pagamento",
] as const;

const emptyDraft: BookingDraft = {
  serviceId: null,
  optionIds: [],
  date: null,
  startAt: null,
  customer: {
    name: "",
    phone: "",
    email: "",
    notes: "",
    acceptedPolicy: false,
  },
};

export default function AgendarPage() {
  const router = useRouter();
  const data = useAppData();
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<BookingDraft>(emptyDraft);
  const [countdown, setCountdown] = useState(30 * 60);
  const [pixCode, setPixCode] = useState("");

  useEffect(() => {
    const saved = dataStore.getBookingDraft();
    if (saved?.serviceId) setDraft(saved);
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) dataStore.saveBookingDraft(draft);
  }, [draft, ready]);

  const service = data.services.find((s) => s.id === draft.serviceId && s.active);
  const options = data.options.filter((o) => draft.optionIds.includes(o.id));
  const availableOptions = draft.serviceId
    ? data.options.filter(
        (o) =>
          o.active &&
          (o.serviceIds.length === 0 || o.serviceIds.includes(draft.serviceId!))
      )
    : [];

  const durationMinutes =
    (service?.durationMinutes ?? 0) +
    options.reduce((s, o) => s + o.durationAdjustmentMinutes, 0);
  const totalPrice =
    (service?.price ?? 0) + options.reduce((s, o) => s + o.priceAdjustment, 0);
  const depositAmount = calculateDeposit(totalPrice, data.settings.depositAmount);
  const remainingAmount = calculateRemaining(totalPrice, data.settings.depositAmount);

  const days = useMemo(() => {
    const from = startOfDay(new Date());
    return Array.from({ length: data.settings.availableDaysAhead }, (_, i) =>
      addDays(from, i)
    );
  }, [data.settings.availableDaysAhead]);

  const slots = useMemo(() => {
    if (!draft.date || !service) return [];
    return getAvailableSlots({
      date: parseISO(draft.date),
      durationMinutes,
      bufferMinutes: service.bufferMinutes,
      schedule: data.settings.schedule,
      lunchBreak: data.settings.lunchBreak,
      blockedPeriods: data.blockedPeriods,
      appointments: data.appointments,
      slotIntervalMinutes: data.settings.slotIntervalMinutes,
      minAdvanceHours: data.settings.minAdvanceHours,
      excludeAppointmentId: draft.appointmentId,
    });
  }, [
    draft.date,
    draft.appointmentId,
    service,
    durationMinutes,
    data.settings,
    data.blockedPeriods,
    data.appointments,
  ]);

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      name: draft.customer.name,
      phone: draft.customer.phone,
      email: draft.customer.email,
      notes: draft.customer.notes,
      acceptedPolicy: draft.customer.acceptedPolicy,
    },
  });

  useEffect(() => {
    if (step === 3) {
      form.reset({
        name: draft.customer.name,
        phone: draft.customer.phone
          ? formatPhoneBR(draft.customer.phone)
          : "",
        email: draft.customer.email,
        notes: draft.customer.notes,
        acceptedPolicy: draft.customer.acceptedPolicy,
      });
    }
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Countdown for payment
  useEffect(() => {
    if (step !== 5 || !draft.appointmentId) return;
    const apt = dataStore.getAppointment(draft.appointmentId);
    if (!apt?.expiresAt) return;

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(apt.expiresAt!).getTime() - Date.now()) / 1000)
      );
      setCountdown(remaining);
      if (remaining <= 0 && apt.status === "pending_payment") {
        dataStore.updateAppointmentStatus(
          apt.id,
          "expired",
          "Pagamento expirado"
        );
        toast.error("O tempo para pagamento expirou. O horário foi liberado.");
        dataStore.clearBookingDraft();
        setDraft(emptyDraft);
        setStep(0);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [step, draft.appointmentId]);

  const goNext = () => setStep((s) => Math.min(s + 1, STEPS.length - 1));
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const toggleOption = (id: string) => {
    setDraft((d) => ({
      ...d,
      optionIds: d.optionIds.includes(id)
        ? d.optionIds.filter((x) => x !== id)
        : [...d.optionIds, id],
      startAt: null,
    }));
  };

  const createPendingReservation = useCallback(() => {
    if (!service || !draft.startAt) return;

    const startAt = draft.startAt;
    const endAt = addMinutes(parseISO(startAt), durationMinutes).toISOString();
    const expiresAt = addMinutes(new Date(), 30).toISOString();

    const customer = dataStore.upsertCustomer({
      name: draft.customer.name,
      phone: draft.customer.phone,
      email: draft.customer.email || undefined,
    });

    // Cancel previous pending if re-confirming
    if (draft.appointmentId) {
      const prev = dataStore.getAppointment(draft.appointmentId);
      if (prev?.status === "pending_payment") {
        dataStore.updateAppointmentStatus(prev.id, "cancelled", "Substituído");
      }
    }

    const appointment = dataStore.createAppointment({
      customerId: customer.id,
      serviceId: service.id,
      optionIds: draft.optionIds,
      startAt,
      endAt,
      status: "pending_payment",
      totalPrice,
      depositAmount,
      notes: draft.customer.notes || undefined,
      expiresAt,
      historyAction: "Reserva temporária criada",
    });

    const fakePix = `00020126580014BR.GOV.BCB.PIX0136${generateId("pix")}520400005303986540${depositAmount.toFixed(2)}5802BR5915GABI BARROS NAILS6009RECIFE PE62070503***6304ABCD`;
    setPixCode(fakePix);
    setDraft((d) => ({ ...d, appointmentId: appointment.id }));
    setCountdown(30 * 60);
    goNext();
  }, [service, draft, durationMinutes, totalPrice, depositAmount]);

  const confirmPayment = () => {
    if (!draft.appointmentId) return;
    dataStore.updateAppointmentStatus(
      draft.appointmentId,
      "confirmed",
      "Pagamento Pix simulado aprovado"
    );
    const id = draft.appointmentId;
    dataStore.clearBookingDraft();
    router.push(`/agendar/confirmacao?id=${id}`);
  };

  const cancelPayment = () => {
    if (draft.appointmentId) {
      dataStore.updateAppointmentStatus(
        draft.appointmentId,
        "cancelled",
        "Pagamento cancelado pela cliente"
      );
    }
    toast.message("Pagamento cancelado. O horário foi liberado.");
    dataStore.clearBookingDraft();
    setDraft(emptyDraft);
    setStep(0);
  };

  const simulateExpiry = () => {
    if (!draft.appointmentId) return;
    dataStore.updateAppointmentStatus(
      draft.appointmentId,
      "expired",
      "Expiração simulada"
    );
    toast.error("Pagamento expirado (simulação). Horário liberado.");
    dataStore.clearBookingDraft();
    setDraft(emptyDraft);
    setStep(0);
  };

  const onCustomerSubmit = (values: CustomerFormValues) => {
    setDraft((d) => ({
      ...d,
      customer: {
        name: values.name,
        phone: onlyDigits(values.phone),
        email: values.email || "",
        notes: values.notes || "",
        acceptedPolicy: true,
      },
    }));
    goNext();
  };

  const copyPix = async () => {
    try {
      await navigator.clipboard.writeText(pixCode);
      toast.success("Código Pix copiado!");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  const SummaryCard = () => (
    <aside className="rounded-2xl border border-[var(--color-border)] bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wider text-[var(--color-muted-foreground)]">
        Resumo
      </p>
      <div className="mt-2 space-y-1.5 text-sm">
        <div className="flex justify-between gap-2">
          <span className="text-[var(--color-muted-foreground)]">Serviço</span>
          <span className="text-right font-medium">{service?.name ?? "—"}</span>
        </div>
        {options.length > 0 && (
          <div className="flex justify-between gap-2">
            <span className="text-[var(--color-muted-foreground)]">Adicionais</span>
            <span className="max-w-[55%] text-right break-words">
              {options.map((o) => o.name).join(", ")}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span className="text-[var(--color-muted-foreground)]">Duração</span>
          <span>{durationMinutes ? formatDuration(durationMinutes) : "—"}</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-[var(--color-border)] pt-2">
          <span className="text-[var(--color-muted-foreground)]">Total</span>
          <span className="font-semibold">{formatCurrency(totalPrice)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[var(--color-muted-foreground)]">Sinal</span>
          <span className="text-[var(--color-primary)]">
            {formatCurrency(depositAmount)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[var(--color-muted-foreground)]">Restante</span>
          <span>{formatCurrency(remainingAmount)}</span>
        </div>
      </div>
    </aside>
  );

  const mobileContinue = (() => {
    if (step === 1) {
      return { label: "Continuar", disabled: false, onClick: goNext };
    }
    if (step === 2) {
      return {
        label: "Continuar",
        disabled: !draft.startAt,
        onClick: goNext,
      };
    }
    if (step === 3) {
      return {
        label: "Continuar",
        disabled: false,
        onClick: () => form.handleSubmit(onCustomerSubmit)(),
      };
    }
    if (step === 4) {
      return {
        label: "Confirmar e gerar Pix",
        disabled: !service || !draft.startAt,
        onClick: createPendingReservation,
      };
    }
    return null;
  })();

  if (!ready || !data.services.length) {
    return (
      <div className="bg-atmosphere min-h-screen">
        <LoadingState label="Preparando agendamento..." />
      </div>
    );
  }

  const mm = String(Math.floor(countdown / 60)).padStart(2, "0");
  const ss = String(countdown % 60).padStart(2, "0");
  const showMobileBar = step > 0 && step < 5;

  return (
    <div
      className={cn(
        "bg-atmosphere min-h-screen md:pb-12",
        showMobileBar ? "pb-[calc(9.5rem+env(safe-area-inset-bottom))]" : "pb-8"
      )}
    >
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)]/70 bg-[var(--color-background)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          {step === 0 ? (
            <Button asChild variant="ghost" size="icon" aria-label="Voltar ao início">
              <Link href="/">
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </Button>
          ) : step < 5 ? (
            <Button variant="ghost" size="icon" onClick={goBack} aria-label="Voltar">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          ) : (
            <div className="w-10" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-medium">Agendar</p>
            <p className="text-xs text-[var(--color-muted-foreground)]">
              Etapa {step + 1} de {STEPS.length} · {STEPS[step]}
            </p>
          </div>
        </div>
        <div className="mx-auto flex max-w-3xl gap-1 px-4 pb-3">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors",
                i <= step ? "bg-[var(--color-primary)]" : "bg-[var(--color-border)]"
              )}
            />
          ))}
        </div>
      </header>

      <main className="mx-auto grid max-w-3xl gap-6 px-4 py-6 md:grid-cols-[1fr_260px]">
        <div className="min-w-0">
          {/* Step 1: Service */}
          {step === 0 && (
            <div className="space-y-3 animate-fade-up">
              <h1 className="font-display text-2xl font-medium">Escolha o serviço</h1>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Selecione o atendimento desejado para continuar.
              </p>
              <div className="mt-4 space-y-3">
                {data.services
                  .filter((s) => s.active)
                  .map((s) => {
                    const selected = draft.serviceId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setDraft((d) => ({
                            ...d,
                            serviceId: s.id,
                            optionIds: [],
                            startAt: null,
                            date: null,
                          }));
                        }}
                        className={cn(
                          "w-full rounded-2xl border bg-white p-4 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]",
                          selected
                            ? "border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]"
                            : "border-[var(--color-border)] hover:border-[var(--color-accent)]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium">{s.name}</p>
                            <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                              {s.description}
                            </p>
                            <p className="mt-2 flex items-center gap-1 text-xs text-[var(--color-muted-foreground)]">
                              <Clock className="h-3.5 w-3.5" />
                              {formatDuration(s.durationMinutes)}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <span className="font-semibold text-[var(--color-primary)]">
                              {formatCurrency(s.price)}
                            </span>
                            {selected && (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-primary)] text-white">
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
              </div>
              <Button
                className="mt-4 w-full"
                disabled={!draft.serviceId}
                onClick={goNext}
              >
                Continuar
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Step 2: Options */}
          {step === 1 && (
            <div className="space-y-3 animate-fade-up pb-2">
              <h1 className="font-display text-2xl font-medium">
                Personalize o atendimento
              </h1>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Adicionais opcionais. Você pode selecionar mais de um.
              </p>
              <div className="mt-4 space-y-3">
                {availableOptions.length === 0 && (
                  <p className="rounded-xl bg-[var(--color-muted)] p-4 text-sm text-[var(--color-muted-foreground)]">
                    Nenhum adicional disponível para este serviço.
                  </p>
                )}
                {availableOptions.map((opt) => {
                  const selected = draft.optionIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleOption(opt.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]",
                        selected
                          ? "border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]"
                          : "border-[var(--color-border)]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                          selected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                            : "border-[var(--color-border)]"
                        )}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{opt.name}</p>
                        {opt.description && (
                          <p className="mt-0.5 text-sm text-[var(--color-muted-foreground)]">
                            {opt.description}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                          +{formatCurrency(opt.priceAdjustment)} · +
                          {formatDuration(opt.durationAdjustmentMinutes)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <Button className="mt-4 hidden w-full md:inline-flex" onClick={goNext}>
                Continuar
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Step 3: Date & time */}
          {step === 2 && (
            <div className="space-y-4 animate-fade-up">
              <h1 className="font-display text-2xl font-medium">Escolha data e horário</h1>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Próximos {data.settings.availableDaysAhead} dias. Apenas horários que
                cabem na duração do seu atendimento.
              </p>

              <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                {days.map((day) => {
                  const daySchedule = data.settings.schedule.find(
                    (s) => s.dayOfWeek === day.getDay()
                  );
                  const open = daySchedule?.open ?? false;
                  const key = format(day, "yyyy-MM-dd");
                  const selected = draft.date === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!open}
                      onClick={() =>
                        setDraft((d) => ({ ...d, date: key, startAt: null }))
                      }
                      className={cn(
                        "flex w-[4.5rem] shrink-0 flex-col items-center rounded-2xl border px-2 py-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]",
                        !open && "cursor-not-allowed opacity-40",
                        selected
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                          : "border-[var(--color-border)] bg-white hover:border-[var(--color-accent)]"
                      )}
                    >
                      <span className="text-[10px] uppercase tracking-wide opacity-80">
                        {formatWeekdayShort(day)}
                      </span>
                      <span className="font-display text-2xl font-medium leading-none">
                        {format(day, "d")}
                      </span>
                      <span className="mt-1 text-[10px] uppercase">
                        {formatMonthShort(day)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {draft.date && (
                <div>
                  <p className="mb-3 text-sm font-medium capitalize">
                    {formatDateLong(parseISO(draft.date))}
                  </p>
                  {slots.length === 0 ? (
                    <p className="rounded-xl bg-[var(--color-muted)] p-4 text-sm text-[var(--color-muted-foreground)]">
                      Nenhum horário disponível neste dia para a duração selecionada.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {slots.map((slot) => {
                        const selected =
                          draft.startAt === slot.start.toISOString();
                        return (
                          <button
                            key={slot.start.toISOString()}
                            type="button"
                            onClick={() =>
                              setDraft((d) => ({
                                ...d,
                                startAt: slot.start.toISOString(),
                              }))
                            }
                            className={cn(
                              "rounded-xl border py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]",
                              selected
                                ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                                : "border-[var(--color-border)] bg-white hover:border-[var(--color-accent)]"
                            )}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <Button
                className="mt-4 hidden w-full md:inline-flex"
                disabled={!draft.startAt}
                onClick={goNext}
              >
                Continuar
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Step 4: Customer data */}
          {step === 3 && (
            <form
              id="customer-form"
              onSubmit={form.handleSubmit(onCustomerSubmit)}
              className="space-y-4 animate-fade-up"
            >
              <h1 className="font-display text-2xl font-medium">Seus dados</h1>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Usaremos o WhatsApp para confirmações e lembretes.
              </p>

              <div className="space-y-2">
                <Label htmlFor="name">Nome completo</Label>
                <Input id="name" autoComplete="name" {...form.register("name")} />
                {form.formState.errors.name && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">WhatsApp</Label>
                <Input
                  id="phone"
                  inputMode="tel"
                  placeholder="(81) 98765-4321"
                  {...form.register("phone")}
                  onChange={(e) =>
                    form.setValue("phone", formatPhoneBR(e.target.value), {
                      shouldValidate: true,
                    })
                  }
                />
                {form.formState.errors.phone && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.phone.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">E-mail (opcional)</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...form.register("email")}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Observações</Label>
                <Textarea
                  id="notes"
                  placeholder="Preferências de cor, alergias, etc."
                  {...form.register("notes")}
                />
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-white p-4">
                <Checkbox
                  id="policy"
                  checked={form.watch("acceptedPolicy") === true}
                  onCheckedChange={(v) =>
                    form.setValue("acceptedPolicy", v === true, {
                      shouldValidate: true,
                    })
                  }
                />
                <Label htmlFor="policy" className="text-sm font-normal leading-relaxed">
                  Li e aceito a política de cancelamento: {data.settings.cancellationPolicy}
                </Label>
              </div>
              {form.formState.errors.acceptedPolicy && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.acceptedPolicy.message}
                </p>
              )}

              <Button type="submit" className="hidden w-full md:inline-flex">
                Continuar
                <ChevronRight className="h-4 w-4" />
              </Button>
            </form>
          )}

          {/* Step 5: Review */}
          {step === 4 && service && draft.startAt && (
            <div className="space-y-4 animate-fade-up">
              <h1 className="font-display text-2xl font-medium">Revisão</h1>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Confira os detalhes antes de gerar o Pix.
              </p>
              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-white p-5 text-sm shadow-sm">
                {[
                  ["Cliente", draft.customer.name],
                  ["WhatsApp", formatPhoneBR(draft.customer.phone)],
                  ["Serviço", service.name],
                  [
                    "Adicionais",
                    options.length ? options.map((o) => o.name).join(", ") : "Nenhum",
                  ],
                  ["Data", formatDateLong(parseISO(draft.startAt))],
                  ["Horário", formatTime(draft.startAt)],
                  [
                    "Término previsto",
                    formatTime(addMinutes(parseISO(draft.startAt), durationMinutes)),
                  ],
                  ["Duração", formatDuration(durationMinutes)],
                  ["Valor total", formatCurrency(totalPrice)],
                  ["Sinal", formatCurrency(depositAmount)],
                  ["Restante no atendimento", formatCurrency(remainingAmount)],
                  ["Observações", draft.customer.notes || "—"],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <span className="text-[var(--color-muted-foreground)]">{label}</span>
                    <span className="max-w-[60%] text-right font-medium">{value}</span>
                  </div>
                ))}
              </div>
              <div className="hidden gap-2 md:flex md:flex-col lg:flex-row">
                <Button variant="outline" className="flex-1" onClick={() => setStep(0)}>
                  Voltar e editar
                </Button>
                <Button className="flex-1" onClick={createPendingReservation}>
                  Confirmar e gerar Pix
                </Button>
              </div>
              <Button
                variant="outline"
                className="w-full md:hidden"
                onClick={() => setStep(0)}
              >
                Voltar e editar
              </Button>
            </div>
          )}

          {/* Step 6: Pix */}
          {step === 5 && (
            <div className="space-y-4 animate-fade-up pb-6">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Seu horário está <strong>temporariamente reservado</strong>. Conclua o
                pagamento do sinal em até 30 minutos.
              </div>
              <h1 className="font-display text-2xl font-medium">Pagamento Pix</h1>
              <p className="text-3xl font-semibold text-[var(--color-primary)]">
                {formatCurrency(depositAmount)}
              </p>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Tempo restante:{" "}
                <span className="font-mono font-semibold text-[var(--color-foreground)]">
                  {mm}:{ss}
                </span>
              </p>

              <div className="flex justify-center rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-sm">
                <QRCodeSVG value={pixCode || "pix-simulado"} size={200} level="M" />
              </div>

              <div className="space-y-2">
                <Label>Código Pix copia e cola</Label>
                <div className="flex gap-2">
                  <Input readOnly value={pixCode} className="font-mono text-xs" />
                  <Button type="button" variant="outline" onClick={copyPix} aria-label="Copiar código Pix">
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <Button className="w-full" onClick={confirmPayment}>
                <Sparkles className="h-4 w-4" />
                Simular pagamento aprovado
              </Button>
              <Button variant="outline" className="w-full" onClick={cancelPayment}>
                Cancelar pagamento
              </Button>
              <button
                type="button"
                onClick={simulateExpiry}
                className="mx-auto block text-xs text-[var(--color-muted-foreground)] underline-offset-2 hover:underline"
              >
                Simular expiração
              </button>
            </div>
          )}
        </div>

        {step > 0 && step < 5 && (
          <div className="hidden md:block">
            <div className="sticky top-24">
              <SummaryCard />
            </div>
          </div>
        )}
      </main>

      {showMobileBar && mobileContinue && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-border)] bg-white/95 px-4 pt-3 shadow-[0_-8px_30px_rgba(42,36,34,0.08)] backdrop-blur-md md:hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-end justify-between gap-3 text-sm">
            <div className="min-w-0">
              <p className="truncate text-xs text-[var(--color-muted-foreground)]">
                {service?.name ?? "Serviço"}
                {durationMinutes ? ` · ${formatDuration(durationMinutes)}` : ""}
              </p>
              <p className="font-semibold">{formatCurrency(totalPrice)}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs text-[var(--color-muted-foreground)]">Sinal</p>
              <p className="font-semibold text-[var(--color-primary)]">
                {formatCurrency(depositAmount)}
              </p>
            </div>
          </div>
          <Button
            className="w-full"
            disabled={mobileContinue.disabled}
            onClick={mobileContinue.onClick}
          >
            {mobileContinue.label}
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
