"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatDuration } from "@/lib/formatters";
import { generateId } from "@/lib/utils";
import { optionFormSchema, type OptionFormValues } from "@/schemas";
import type { ServiceOption } from "@/types";
import { EmptyState } from "@/components/ui-states";

export default function AdicionaisPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceOption | null>(null);

  const form = useForm<OptionFormValues>({
    resolver: zodResolver(optionFormSchema),
    defaultValues: {
      name: "",
      description: "",
      priceAdjustment: 0,
      durationAdjustmentMinutes: 0,
      active: true,
      serviceIds: [],
    },
  });

  const serviceIds = form.watch("serviceIds") || [];

  const openNew = () => {
    setEditing(null);
    form.reset({
      name: "",
      description: "",
      priceAdjustment: 0,
      durationAdjustmentMinutes: 0,
      active: true,
      serviceIds: [],
    });
    setOpen(true);
  };

  const openEdit = (opt: ServiceOption) => {
    setEditing(opt);
    form.reset({
      name: opt.name,
      description: opt.description ?? "",
      priceAdjustment: opt.priceAdjustment,
      durationAdjustmentMinutes: opt.durationAdjustmentMinutes,
      active: opt.active,
      serviceIds: opt.serviceIds,
    });
    setOpen(true);
  };

  const onSubmit = async (values: OptionFormValues) => {
    const option: ServiceOption = {
      id: editing?.id ?? generateId("opt"),
      name: values.name,
      description: values.description,
      priceAdjustment: values.priceAdjustment,
      durationAdjustmentMinutes: values.durationAdjustmentMinutes,
      active: values.active,
      serviceIds: values.serviceIds,
    };
    try {
      await dataStore.saveOption(option);
      toast.success(editing ? "Adicional atualizado" : "Adicional criado");
      setOpen(false);
    } catch {
      toast.error("Não consegui salvar o adicional no banco.");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium">Adicionais</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Acréscimos de preço e duração. Lista vazia = todos os serviços.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Novo adicional
        </Button>
      </div>

      {data.options.length === 0 ? (
        <EmptyState title="Nenhum adicional" />
      ) : (
        <ul className="space-y-2">
          {data.options.map((o) => (
            <li
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-sm"
            >
              <div>
                <p className="font-medium">
                  {o.name}{" "}
                  {!o.active && (
                    <span className="text-xs text-[var(--color-muted-foreground)]">(inativo)</span>
                  )}
                </p>
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  +{formatCurrency(o.priceAdjustment)} · +
                  {formatDuration(o.durationAdjustmentMinutes)} ·{" "}
                  {o.serviceIds.length
                    ? `${o.serviceIds.length} serviço(s)`
                    : "Todos os serviços"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={o.active}
                  onCheckedChange={(active) => {
                    void dataStore.saveOption({ ...o, active }).then(
                      () => toast.success(active ? "Ativado" : "Desativado"),
                      () => toast.error("Não consegui atualizar o adicional."),
                    );
                  }}
                />
                <Button size="sm" variant="outline" onClick={() => openEdit(o)}>
                  Editar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {editing ? "Editar adicional" : "Novo adicional"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" {...form.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea id="description" {...form.register("description")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="priceAdjustment">Acréscimo (R$)</Label>
                <Input
                  id="priceAdjustment"
                  type="number"
                  {...form.register("priceAdjustment")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="durationAdjustmentMinutes">Acréscimo (min)</Label>
                <Input
                  id="durationAdjustmentMinutes"
                  type="number"
                  {...form.register("durationAdjustmentMinutes")}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Serviços relacionados (vazio = todos)</Label>
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-[var(--color-border)] p-3">
                {data.services.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={serviceIds.includes(s.id)}
                      onCheckedChange={(checked) => {
                        form.setValue(
                          "serviceIds",
                          checked
                            ? [...serviceIds, s.id]
                            : serviceIds.filter((id) => id !== s.id)
                        );
                      }}
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={form.watch("active")}
                onCheckedChange={(v) => form.setValue("active", v)}
              />
              <Label>Ativo</Label>
            </div>
            <Button type="submit" className="w-full">
              Salvar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
