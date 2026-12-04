"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StudioSettings } from "@/types";

const DAY_NAMES = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

export default function ConfiguracoesPage() {
  const data = useAppData();
  const form = useForm<StudioSettings>({
    defaultValues: data.settings,
  });

  useEffect(() => {
    form.reset(data.settings);
  }, [data.settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const schedule = form.watch("schedule");
  const lunch = form.watch("lunchBreak");

  const onSubmit = async (values: StudioSettings) => {
    try {
      await dataStore.saveSettings(values);
      toast.success("Configurações salvas.");
    } catch {
      toast.error("Não consegui salvar as configurações no banco.");
    }
  };

  const resetPrototype = async () => {
    if (
      !confirm(
        "Isso apaga os dados do banco e restaura o protótipo inicial. Continuar?"
      )
    ) {
      return;
    }
    try {
      const seed = await dataStore.resetToSeed();
      toast.success("Dados iniciais restaurados");
      form.reset(seed.settings);
    } catch {
      toast.error("Não consegui restaurar os dados.");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-3xl font-medium">Configurações</h1>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Alterações refletem na área pública de agendamento
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">Negócio</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="businessName">Nome do negócio</Label>
              <Input id="businessName" {...form.register("businessName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="professionalName">Nome da profissional</Label>
              <Input id="professionalName" {...form.register("professionalName")} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" {...form.register("phone")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" {...form.register("email")} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Endereço</Label>
              <Input id="address" {...form.register("address")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressComplement">Complemento</Label>
              <Input id="addressComplement" {...form.register("addressComplement")} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">Agenda</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="depositAmount">Sinal (R$)</Label>
                <Input
                  id="depositAmount"
                  type="number"
                  min={0}
                  {...form.register("depositAmount", { valueAsNumber: true })}
                />
                <p className="text-xs text-[var(--color-muted-foreground)]">
                  Valor do Pix para reservar. O restante a cliente paga no atendimento.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="availableDaysAhead">Dias disponíveis</Label>
                <Input
                  id="availableDaysAhead"
                  type="number"
                  {...form.register("availableDaysAhead", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="minAdvanceHours">Antecedência (h)</Label>
                <Input
                  id="minAdvanceHours"
                  type="number"
                  {...form.register("minAdvanceHours", { valueAsNumber: true })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="slotIntervalMinutes">Intervalo entre horários (min)</Label>
              <Input
                id="slotIntervalMinutes"
                type="number"
                {...form.register("slotIntervalMinutes", { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-3">
              <Label>Funcionamento por dia</Label>
              {schedule?.map((day, index) => (
                <div
                  key={day.dayOfWeek}
                  className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--color-muted)]/50 px-3 py-2"
                >
                  <span className="w-20 text-sm font-medium">
                    {DAY_NAMES[day.dayOfWeek]}
                  </span>
                  <Switch
                    checked={day.open}
                    onCheckedChange={(open) => {
                      const next = [...schedule];
                      next[index] = { ...next[index], open };
                      form.setValue("schedule", next);
                    }}
                  />
                  <Input
                    type="time"
                    className="w-28"
                    value={day.openTime}
                    disabled={!day.open}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[index] = { ...next[index], openTime: e.target.value };
                      form.setValue("schedule", next);
                    }}
                  />
                  <span className="text-xs text-[var(--color-muted-foreground)]">até</span>
                  <Input
                    type="time"
                    className="w-28"
                    value={day.closeTime}
                    disabled={!day.open}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[index] = { ...next[index], closeTime: e.target.value };
                      form.setValue("schedule", next);
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-xl border border-[var(--color-border)] p-4">
              <div className="flex items-center gap-2">
                <Switch
                  checked={lunch?.enabled}
                  onCheckedChange={(enabled) =>
                    form.setValue("lunchBreak", { ...lunch, enabled })
                  }
                />
                <Label>Intervalo de almoço</Label>
              </div>
              <div className="flex gap-3">
                <Input
                  type="time"
                  value={lunch?.startTime ?? "12:00"}
                  disabled={!lunch?.enabled}
                  onChange={(e) =>
                    form.setValue("lunchBreak", {
                      ...lunch,
                      startTime: e.target.value,
                    })
                  }
                />
                <Input
                  type="time"
                  value={lunch?.endTime ?? "13:00"}
                  disabled={!lunch?.enabled}
                  onChange={(e) =>
                    form.setValue("lunchBreak", {
                      ...lunch,
                      endTime: e.target.value,
                    })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">Política e WhatsApp</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cancellationPolicy">Política de cancelamento</Label>
              <Textarea
                id="cancellationPolicy"
                rows={4}
                {...form.register("cancellationPolicy")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsappMessage">Mensagem padrão WhatsApp</Label>
              <Textarea id="whatsappMessage" {...form.register("whatsappMessage")} />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full">
          Salvar configurações
        </Button>
      </form>

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="font-display text-xl">Protótipo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Restaura serviços, clientes, agendamentos e configurações iniciais.
            Útil para demonstrações.
          </p>
          <Button type="button" variant="outline" onClick={resetPrototype}>
            Restaurar dados iniciais
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
