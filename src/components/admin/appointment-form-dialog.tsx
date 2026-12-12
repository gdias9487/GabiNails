"use client";

import { useEffect, useMemo, useState } from "react";
import { addMinutes, format, parseISO } from "date-fns";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { dataStore } from "@/lib/repositories/data-store";
import { getAvailableSlots, hasConflict, buildBusyIntervals } from "@/lib/availability";
import { ART_LEVELS, serviceTakesArt } from "@/lib/booking-calendar";
import { calculateDeposit, onlyDigits } from "@/lib/utils";
import {
  adminAppointmentSchema,
  type AdminAppointmentValues,
} from "@/schemas";
import type { AppData, Appointment, AppointmentStatus } from "@/types";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: Appointment | null;
  data: AppData;
  onSaved?: () => void;
}

export function AppointmentFormDialog({
  open,
  onOpenChange,
  appointment,
  data,
  onSaved,
}: Props) {
  const form = useForm<AdminAppointmentValues>({
    resolver: zodResolver(adminAppointmentSchema),
    defaultValues: {
      customerId: "",
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      serviceId: "",
      optionIds: [],
      date: format(new Date(), "yyyy-MM-dd"),
      startTime: "09:00",
      durationMinutes: 60,
      totalPrice: 0,
      status: "confirmed",
      notes: "",
    },
  });

  const [artLevel, setArtLevel] = useState("");
  const serviceId = form.watch("serviceId");
  const optionIds = form.watch("optionIds") || [];
  const date = form.watch("date");
  const startTime = form.watch("startTime");
  const durationMinutes = form.watch("durationMinutes");

  const service = data.services.find((s) => s.id === serviceId);
  const availableOptions = data.options.filter(
    (o) =>
      o.active &&
      (o.serviceIds.length === 0 || (serviceId && o.serviceIds.includes(serviceId)))
  );

  useEffect(() => {
    if (!open) return;
    if (appointment) {
      const customer = data.customers.find((c) => c.id === appointment.customerId);
      const start = parseISO(appointment.startAt);
      const end = parseISO(appointment.endAt);
      const duration = Math.round((end.getTime() - start.getTime()) / 60000);
      form.reset({
        customerId: appointment.customerId,
        customerName: customer?.name ?? "",
        customerPhone: customer?.phone ?? "",
        customerEmail: customer?.email ?? "",
        serviceId: appointment.serviceId,
        optionIds: appointment.optionIds,
        date: format(start, "yyyy-MM-dd"),
        startTime: format(start, "HH:mm"),
        durationMinutes: duration,
        totalPrice: appointment.totalPrice,
        status: appointment.status,
        notes: (() => {
          const raw = appointment.notes ?? "";
          const current = data.services.find((item) => item.id === appointment.serviceId);
          if (!current || !serviceTakesArt(current.name)) return raw;
          return raw
            .split("\n")
            .filter((line) => !line.startsWith("Nail art junto:"))
            .join("\n")
            .trim();
        })(),
      });
    } else {
      form.reset({
        customerId: "",
        customerName: "",
        customerPhone: "",
        customerEmail: "",
        serviceId: data.services.find((s) => s.active)?.id ?? "",
        optionIds: [],
        date: format(new Date(), "yyyy-MM-dd"),
        startTime: "09:00",
        durationMinutes: 60,
        totalPrice: 0,
        status: "confirmed",
        notes: "",
      });
    }
    const savedArt = ART_LEVELS.find((level) => (appointment?.notes ?? "").includes(`Nail art junto: ${level.title}`));
    setArtLevel(savedArt?.id ?? "");
  }, [open, appointment]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosenArt = ART_LEVELS.find((level) => level.id === artLevel);
  const takesArt = Boolean(service && serviceTakesArt(service.name));

  // Auto price/duration when service/options change (only for new or when service changes)
  useEffect(() => {
    if (!service || appointment) return;
    const opts = data.options.filter((o) => optionIds.includes(o.id));
    const art = takesArt ? ART_LEVELS.find((level) => level.id === artLevel) : undefined;
    const duration =
      service.durationMinutes +
      opts.reduce((s, o) => s + o.durationAdjustmentMinutes, 0) +
      (art?.minutes ?? 0);
    const price =
      service.price +
      opts.reduce((s, o) => s + o.priceAdjustment, 0) +
      (service.priceOnRequest ? 0 : (art?.price ?? 0));
    form.setValue("durationMinutes", duration);
    form.setValue("totalPrice", service.priceOnRequest ? 0 : price);
  }, [serviceId, optionIds.join(","), artLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  const conflict = useMemo(() => {
    if (!date || !startTime || !durationMinutes) return false;
    const startAt = parseISO(`${date}T${startTime}:00`);
    const endAt = addMinutes(startAt, Number(durationMinutes));
    const busy = buildBusyIntervals({
      date: startAt,
      appointments: data.appointments,
      blockedPeriods: data.blockedPeriods,
      lunchBreak: data.settings.lunchBreak,
      excludeAppointmentId: appointment?.id,
    });
    return hasConflict(startAt, endAt, busy);
  }, [
    date,
    startTime,
    durationMinutes,
    data.appointments,
    data.blockedPeriods,
    data.settings.lunchBreak,
    service,
    appointment,
  ]);

  const suggestedSlots = useMemo(() => {
    if (!date || !service) return [];
    return getAvailableSlots({
      date: parseISO(date),
      durationMinutes: Number(durationMinutes) || service.durationMinutes,
      schedule: data.settings.schedule,
      lunchBreak: data.settings.lunchBreak,
      blockedPeriods: data.blockedPeriods,
      appointments: data.appointments,
      slotIntervalMinutes: data.settings.slotIntervalMinutes,
      minAdvanceHours: 0,
      excludeAppointmentId: appointment?.id,
    }).slice(0, 12);
  }, [date, service, durationMinutes, data, appointment]);

  const onSubmit = async (values: AdminAppointmentValues) => {
    const startAt = parseISO(`${values.date}T${values.startTime}:00`);
    const endAt = addMinutes(startAt, Number(values.durationMinutes));

    if (conflict) {
      toast.error("Conflito de horário com outro agendamento ou bloqueio.");
      return;
    }

    try {
      const customer = await dataStore.upsertCustomer({
        id: values.customerId || undefined,
        name: values.customerName,
        phone: onlyDigits(values.customerPhone),
        email: values.customerEmail || undefined,
      });

      const agreed = Number(values.totalPrice);
      const quoteOpen = Boolean(service?.priceOnRequest) && (!Number.isFinite(agreed) || agreed <= 0);
      const depositAmount = quoteOpen
        ? data.settings.depositAmount
        : calculateDeposit(agreed, data.settings.depositAmount);
      const notesBody = (values.notes ?? "")
        .split("\n")
        .filter((line) => !line.startsWith("Nail art junto:"))
        .join("\n")
        .trim();
      const notes = [takesArt && chosenArt ? `Nail art junto: ${chosenArt.title}` : "", notesBody].filter(Boolean).join("\n");

      if (appointment) {
        await dataStore.patchAppointment(
          appointment.id,
          {
            customerId: customer.id,
            serviceId: values.serviceId,
            optionIds: values.optionIds,
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            status: values.status as AppointmentStatus,
            totalPrice: Number(values.totalPrice),
            depositAmount,
            notes,
          },
          "Agendamento editado"
        );
      } else {
        await dataStore.createAppointment({
          customerId: customer.id,
          serviceId: values.serviceId,
          optionIds: values.optionIds,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
          status: values.status as AppointmentStatus,
          totalPrice: Number(values.totalPrice),
          depositAmount,
          notes,
          historyAction: "Criado pelo painel",
        });
      }

      onSaved?.();
      onOpenChange(false);
    } catch {
      toast.error("Não consegui salvar o agendamento no banco.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {appointment ? "Editar agendamento" : "Novo agendamento"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Cliente existente (opcional)</Label>
            <Select
              onValueChange={(id) => {
                const c = data.customers.find((x) => x.id === id);
                if (!c) return;
                form.setValue("customerId", c.id);
                form.setValue("customerName", c.name);
                form.setValue("customerPhone", c.phone);
                form.setValue("customerEmail", c.email ?? "");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecionar cliente..." />
              </SelectTrigger>
              <SelectContent>
                {data.customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="customerName">Nome</Label>
              <Input id="customerName" {...form.register("customerName")} />
              {form.formState.errors.customerName && (
                <p className="text-xs text-[var(--color-primary)]">
                  {form.formState.errors.customerName.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="customerPhone">WhatsApp</Label>
              <Input id="customerPhone" {...form.register("customerPhone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customerEmail">E-mail</Label>
              <Input id="customerEmail" {...form.register("customerEmail")} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Serviço</Label>
            <Controller
              control={form.control}
              name="serviceId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Serviço" />
                  </SelectTrigger>
                  <SelectContent>
                    {data.services.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {takesArt ? (
            <div className="space-y-2">
              <Label>Nail art junto</Label>
              <Select value={artLevel || "none"} onValueChange={(value) => setArtLevel(value === "none" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Sem nail art" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem nail art</SelectItem>
                  {ART_LEVELS.map((level) => (
                    <SelectItem key={level.id} value={level.id}>
                      {level.title} · + R$ {level.price}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {availableOptions.length > 0 && (
            <div className="space-y-2">
              <Label>Adicionais</Label>
              <div className="space-y-2 rounded-xl border border-[var(--color-border)] p-3">
                {availableOptions.map((opt) => (
                  <label key={opt.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={optionIds.includes(opt.id)}
                      onCheckedChange={(checked) => {
                        const next = checked
                          ? [...optionIds, opt.id]
                          : optionIds.filter((id) => id !== opt.id);
                        form.setValue("optionIds", next);
                      }}
                    />
                    {opt.name}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="date">Data</Label>
              <Input id="date" type="date" {...form.register("date")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="startTime">Horário</Label>
              <Input id="startTime" type="time" {...form.register("startTime")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="durationMinutes">Duração (min)</Label>
              <Input
                id="durationMinutes"
                type="number"
                {...form.register("durationMinutes")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="totalPrice">Valor (R$)</Label>
              <Input
                id="totalPrice"
                type="number"
                step="0.01"
                placeholder={service?.priceOnRequest ? "A combinar" : undefined}
                {...form.register("totalPrice")}
              />
              {service?.priceOnRequest ? (
                <p className="text-xs text-[var(--color-muted-foreground)]">
                  Este serviço é a combinar. Preencha quando fecharem o valor. Enquanto estiver vazio, o horário fica reservado com o sinal.
                </p>
              ) : null}
            </div>
          </div>

          {suggestedSlots.length > 0 && (
            <div>
              <p className="mb-2 text-xs text-[var(--color-muted-foreground)]">
                Horários sugeridos
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestedSlots.map((s) => (
                  <button
                    key={s.start.toISOString()}
                    type="button"
                    className="rounded-lg border border-[var(--color-border)] px-2 py-1 text-xs hover:border-[var(--color-primary)]"
                    onClick={() => form.setValue("startTime", s.label)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {conflict && (
            <p className="rounded-xl bg-[#B78388] px-3 py-2 text-sm text-[#F8F1EC]">
              Este horário conflita com outro agendamento, bloqueio ou almoço.
            </p>
          )}

          <div className="space-y-2">
            <Label>Status</Label>
            <Controller
              control={form.control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      [
                        "pending_payment",
                        "confirmed",
                        "completed",
                        "cancelled",
                        "expired",
                        "no_show",
                      ] as const
                    ).map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Observações</Label>
            <Textarea id="notes" {...form.register("notes")} />
          </div>

          <Button type="submit" className="w-full" disabled={conflict}>
            Salvar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
