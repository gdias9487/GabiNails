"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { AccessSettings } from "@/components/admin/access-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { cn } from "@/lib/utils";
import type { StudioSettings } from "@/types";

const SECTIONS = [
  {
    id: "negocio",
    nav: "Negócio",
    title: "Geral",
    description: "Nome, contato e endereço",
  },
  {
    id: "agenda",
    nav: "Agenda",
    title: "Agenda",
    description: "Sinal, dias e horários de atendimento",
  },
  {
    id: "mensagens",
    nav: "Mensagens",
    title: "Mensagens",
    description: "Política de cancelamento e WhatsApp",
  },
  {
    id: "acesso",
    nav: "Acesso",
    title: "Acesso",
    description: "Senha para entrar no painel",
  },
  {
    id: "dados",
    nav: "Dados",
    title: "Dados",
    description: "Restaurar o cadastro inicial",
  },
] as const;

type SettingsSectionId = (typeof SECTIONS)[number]["id"];

const DAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function isSection(value: string): value is SettingsSectionId {
  return SECTIONS.some((section) => section.id === value);
}

export function SettingsScreen({ section }: { section: string }) {
  const router = useRouter();
  const data = useAppData();
  const form = useForm<StudioSettings>({
    defaultValues: data.settings,
  });

  useEffect(() => {
    if (!isSection(section)) router.replace("/admin/configuracoes/negocio");
  }, [section, router]);

  useEffect(() => {
    form.reset(data.settings);
  }, [data.settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = isSection(section) ? section : "negocio";
  const meta = SECTIONS.find((item) => item.id === current) ?? SECTIONS[0];
  const schedule = form.watch("schedule");
  const lunch = form.watch("lunchBreak");
  const businessName = form.watch("businessName");
  const professionalName = form.watch("professionalName");
  const editsStudio = current === "negocio" || current === "agenda" || current === "mensagens";

  const onSubmit = async (values: StudioSettings) => {
    try {
      await dataStore.saveSettings(values);
      toast.success("Configurações salvas.");
    } catch {
      toast.error("Não consegui salvar as configurações no banco.");
    }
  };

  const resetPrototype = async () => {
    if (!confirm("Isso apaga os dados do banco e restaura o protótipo inicial. Continuar?")) return;
    try {
      const seed = await dataStore.resetToSeed();
      toast.success("Dados iniciais restaurados");
      form.reset(seed.settings);
    } catch {
      toast.error("Não consegui restaurar os dados.");
    }
  };

  return (
    <div className="animate-fade-in">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-medium">{businessName || "Configurações"}</h1>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          {professionalName || "Estúdio"}
        </p>
      </header>

      <div className="flex flex-col gap-6 lg:flex-row">
        <nav className="lg:w-52 lg:shrink-0" aria-label="Seções de configuração">
          <ul className="flex gap-1 overflow-x-auto lg:block lg:space-y-1">
            {SECTIONS.map((item) => {
              const active = item.id === current;
              return (
                <li key={item.id} className="shrink-0 lg:shrink">
                  <Link
                    href={`/admin/configuracoes/${item.id}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block whitespace-nowrap border-l-2 py-2 pl-3 text-sm transition-colors",
                      active
                        ? "border-[var(--color-foreground)] font-medium text-[var(--color-foreground)]"
                        : "border-transparent text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]",
                    )}
                  >
                    {item.nav}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section className="min-w-0 flex-1 rounded-2xl bg-[var(--color-card)] px-6 py-6">
          <div className="mb-8 max-w-3xl">
            <h2 className="font-display text-xl font-medium">{meta.title}</h2>
            <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">{meta.description}</p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="max-w-2xl space-y-6" hidden={!editsStudio}>
            <div hidden={current !== "negocio"} className="space-y-4">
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
            </div>

            <div hidden={current !== "agenda"} className="space-y-4">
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
                    Valor do sinal para reservar. O restante a cliente paga no atendimento.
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
                    <span className="w-20 text-sm font-medium">{DAY_NAMES[day.dayOfWeek]}</span>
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
                      onChange={(event) => {
                        const next = [...schedule];
                        next[index] = { ...next[index], openTime: event.target.value };
                        form.setValue("schedule", next);
                      }}
                    />
                    <span className="text-xs text-[var(--color-muted-foreground)]">até</span>
                    <Input
                      type="time"
                      className="w-28"
                      value={day.closeTime}
                      disabled={!day.open}
                      onChange={(event) => {
                        const next = [...schedule];
                        next[index] = { ...next[index], closeTime: event.target.value };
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
                    onCheckedChange={(enabled) => form.setValue("lunchBreak", { ...lunch, enabled })}
                  />
                  <Label>Intervalo de almoço</Label>
                </div>
                <div className="flex gap-3">
                  <Input
                    type="time"
                    value={lunch?.startTime ?? "12:00"}
                    disabled={!lunch?.enabled}
                    onChange={(event) =>
                      form.setValue("lunchBreak", { ...lunch, startTime: event.target.value })
                    }
                  />
                  <Input
                    type="time"
                    value={lunch?.endTime ?? "13:00"}
                    disabled={!lunch?.enabled}
                    onChange={(event) =>
                      form.setValue("lunchBreak", { ...lunch, endTime: event.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div hidden={current !== "mensagens"} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cancellationPolicy">Política de cancelamento</Label>
                <Textarea id="cancellationPolicy" rows={4} {...form.register("cancellationPolicy")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="whatsappMessage">Mensagem padrão WhatsApp</Label>
                <Textarea id="whatsappMessage" {...form.register("whatsappMessage")} />
              </div>
            </div>

            {editsStudio ? (
              <Button type="submit" className="w-full">
                Salvar configurações
              </Button>
            ) : null}
          </form>

          {current === "acesso" ? <AccessSettings /> : null}

          {current === "dados" ? (
            <div className="max-w-xl space-y-3">
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Restaura serviços, clientes, agendamentos e configurações iniciais. Útil para demonstrações.
              </p>
              <Button type="button" variant="outline" onClick={() => void resetPrototype()}>
                Restaurar dados iniciais
              </Button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
