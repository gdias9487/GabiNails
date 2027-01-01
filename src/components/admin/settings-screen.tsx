"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { AccessSettings } from "@/components/admin/access-settings";
import { BusinessSettings } from "@/components/admin/business-settings";
import { MessageSettings } from "@/components/admin/message-settings";
import { ScheduleSettings } from "@/components/admin/schedule-settings";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { normalizeSchedule, scheduleProblem } from "@/lib/schedule-ranges";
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
] as const;

type SettingsSectionId = (typeof SECTIONS)[number]["id"];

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
  const businessName = form.watch("businessName");
  const professionalName = form.watch("professionalName");
  const editsStudio = current === "negocio" || current === "agenda" || current === "mensagens";

  const onSubmit = async (values: StudioSettings) => {
    const problem = scheduleProblem(values.schedule ?? []);
    if (problem) {
      toast.error(problem);
      return;
    }
    try {
      await dataStore.saveSettings({ ...values, schedule: normalizeSchedule(values.schedule) });
      toast.success("Configurações salvas.");
    } catch {
      toast.error("Não consegui salvar as configurações no banco.");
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
                      "block whitespace-nowrap rounded-r-lg border-l-2 py-2 pl-3 pr-3 text-sm transition-colors",
                      active
                        ? "border-[var(--color-primary)] bg-[var(--color-inset)] font-medium text-[var(--color-primary)]"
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

        <section
          className={cn(
            "min-w-0 flex-1",
            current === "acesso" ? "rounded-2xl bg-[var(--color-card)] px-4 py-5 sm:px-6 sm:py-6" : "",
          )}
        >
          {current === "acesso" ? (
            <div className="mb-8 max-w-3xl">
              <h2 className="font-display text-xl font-medium">{meta.title}</h2>
              <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">{meta.description}</p>
            </div>
          ) : null}

          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="max-w-none space-y-6"
            hidden={!editsStudio}
          >
            <div hidden={current !== "negocio"}>
              <BusinessSettings form={form} />
            </div>

            <div hidden={current !== "agenda"}>
              <ScheduleSettings form={form} />
            </div>

            <div hidden={current !== "mensagens"}>
              <MessageSettings form={form} />
            </div>

            {editsStudio ? (
              current === "agenda" ? (
                <Button type="submit" className="w-full">
                  Salvar configurações
                </Button>
              ) : (
                <div className="flex justify-end">
                  <Button type="submit" size="sm">
                    Salvar alterações
                  </Button>
                </div>
              )
            ) : null}
          </form>

          {current === "acesso" ? <AccessSettings /> : null}
        </section>
      </div>
    </div>
  );
}
