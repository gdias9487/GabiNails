"use client";

import type { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StudioSettings } from "@/types";

function addressPreview(address?: string, complement?: string) {
  return [address?.trim(), complement?.trim()].filter(Boolean).join("\n");
}

export function BusinessSettings({ form }: { form: UseFormReturn<StudioSettings> }) {
  const address = form.watch("address");
  const complement = form.watch("addressComplement");
  const preview = addressPreview(address, complement);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="settings-card space-y-4 px-4 py-4 sm:px-5" aria-labelledby="business-info-title">
        <h3 id="business-info-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
          Informações do negócio
        </h3>
        <div className="space-y-1.5">
          <Label htmlFor="businessName">Nome do negócio</Label>
          <Input id="businessName" {...form.register("businessName")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="professionalName">Nome da profissional</Label>
          <Input id="professionalName" {...form.register("professionalName")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="phone">Telefone</Label>
            <Input id="phone" {...form.register("phone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" {...form.register("email")} />
          </div>
        </div>
      </section>

      <section className="settings-card space-y-4 px-4 py-4 sm:px-5" aria-labelledby="business-place-title">
        <h3 id="business-place-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
          Localização
        </h3>
        <div className="space-y-1.5">
          <Label htmlFor="address">Endereço</Label>
          <Input id="address" {...form.register("address")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="addressComplement">Complemento</Label>
          <Input id="addressComplement" {...form.register("addressComplement")} />
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[var(--color-muted-foreground)]">Prévia</p>
          {preview ? (
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[var(--color-foreground)]">{preview}</p>
          ) : (
            <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">O endereço aparece aqui conforme o preenchimento.</p>
          )}
        </div>
      </section>
    </div>
  );
}
