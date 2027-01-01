"use client";

import type { UseFormReturn } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { StudioSettings } from "@/types";

export function MessageSettings({ form }: { form: UseFormReturn<StudioSettings> }) {
  const policy = form.watch("cancellationPolicy") ?? "";
  const whatsapp = form.watch("whatsappMessage") ?? "";
  const businessName = form.watch("businessName") || "Gabi Barros Nails";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]">
      <section className="settings-card space-y-5 px-4 py-4 sm:px-5" aria-labelledby="message-edit-title">
        <h3 id="message-edit-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
          Edição
        </h3>
        <div className="space-y-1.5">
          <div className="flex items-end justify-between gap-3">
            <Label htmlFor="cancellationPolicy">Política de cancelamento</Label>
            <span className="text-xs text-[var(--color-muted-foreground)]">{policy.length} caracteres</span>
          </div>
          <Textarea
            id="cancellationPolicy"
            rows={8}
            className="min-h-[12rem] resize-y"
            {...form.register("cancellationPolicy")}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-end justify-between gap-3">
            <Label htmlFor="whatsappMessage">Mensagem padrão do WhatsApp</Label>
            <span className="text-xs text-[var(--color-muted-foreground)]">{whatsapp.length} caracteres</span>
          </div>
          <Textarea
            id="whatsappMessage"
            rows={6}
            className="min-h-[9rem] resize-y"
            {...form.register("whatsappMessage")}
          />
        </div>
      </section>

      <section className="settings-card space-y-5 px-4 py-4 sm:px-5" aria-labelledby="message-preview-title">
        <h3 id="message-preview-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
          Pré-visualização
        </h3>

        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[var(--color-muted-foreground)]">
            No agendamento
          </p>
          <h4 className="mt-2 font-display text-lg text-[var(--color-primary)]">Termos do agendamento</h4>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">Leia e concorde para seguir com o horário.</p>
          <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[var(--color-foreground)]">
            {policy.trim() || "A política de cancelamento aparece aqui."}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[var(--color-muted-foreground)]">WhatsApp</p>
          <div className="mt-3 max-w-[92%] rounded-2xl rounded-tl-md bg-[var(--color-inset)] px-3 py-2 shadow-sm">
            <p className="text-xs font-medium text-[var(--color-primary)]">{businessName}</p>
            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-[var(--color-foreground)]">
              {whatsapp.trim() || "A mensagem padrão aparece aqui."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
