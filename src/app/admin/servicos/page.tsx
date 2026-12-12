"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatDuration } from "@/lib/formatters";
import { generateId } from "@/lib/utils";
import { optionFormSchema, serviceFormSchema, type OptionFormValues, type ServiceFormValues } from "@/schemas";
import type { Service, ServiceOption } from "@/types";
import { EmptyState } from "@/components/ui-states";

export default function ServicosPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [optionOpen, setOptionOpen] = useState(false);
  const [editingOption, setEditingOption] = useState<ServiceOption | null>(null);

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      name: "",
      description: "",
      price: 0,
      priceOnRequest: false,
      durationMinutes: 60,
      active: true,
    },
  });

  const optionForm = useForm<OptionFormValues>({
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
  const serviceIds = optionForm.watch("serviceIds") || [];
  const priceOnRequest = form.watch("priceOnRequest");

  const openNew = () => {
    setEditing(null);
    form.reset({
      name: "",
      description: "",
      price: 0,
      priceOnRequest: false,
      durationMinutes: 60,
      active: true,
    });
    setOpen(true);
  };

  const openEdit = (service: Service) => {
    setEditing(service);
    form.reset({
      name: service.name,
      description: service.description,
      price: service.price,
      priceOnRequest: Boolean(service.priceOnRequest),
      durationMinutes: service.durationMinutes,
      active: service.active,
    });
    setOpen(true);
  };

  const onSubmit = async (values: ServiceFormValues) => {
    const service: Service = {
      id: editing?.id ?? generateId("svc"),
      ...values,
    };
    try {
      await dataStore.saveService(service);
      toast.success(editing ? "Serviço atualizado" : "Serviço criado");
      setOpen(false);
    } catch {
      toast.error("Não consegui salvar o serviço no banco.");
    }
  };

  const openNewOption = () => {
    setEditingOption(null);
    optionForm.reset({
      name: "",
      description: "",
      priceAdjustment: 0,
      durationAdjustmentMinutes: 0,
      active: true,
      serviceIds: [],
    });
    setOptionOpen(true);
  };

  const openEditOption = (option: ServiceOption) => {
    setEditingOption(option);
    optionForm.reset({
      name: option.name,
      description: option.description ?? "",
      priceAdjustment: option.priceAdjustment,
      durationAdjustmentMinutes: option.durationAdjustmentMinutes,
      active: option.active,
      serviceIds: option.serviceIds,
    });
    setOptionOpen(true);
  };

  const onSubmitOption = async (values: OptionFormValues) => {
    const option: ServiceOption = {
      id: editingOption?.id ?? generateId("opt"),
      name: values.name,
      description: values.description,
      priceAdjustment: values.priceAdjustment,
      durationAdjustmentMinutes: values.durationAdjustmentMinutes,
      active: values.active,
      serviceIds: values.serviceIds,
    };
    try {
      await dataStore.saveOption(option);
      toast.success(editingOption ? "Adicional atualizado" : "Adicional criado");
      setOptionOpen(false);
    } catch {
      toast.error("Não consegui salvar o adicional no banco.");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium">Serviços</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Preço, duração e os adicionais de cada atendimento.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Novo serviço
        </Button>
      </div>

      {data.services.length === 0 ? (
        <EmptyState title="Nenhum serviço cadastrado" />
      ) : (
        <ul className="space-y-2">
          {data.services.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-sm"
            >
              <div>
                <p className="font-medium">
                  {s.name}{" "}
                  {!s.active && (
                    <span className="text-xs text-[var(--color-muted-foreground)]">
                      (inativo)
                    </span>
                  )}
                </p>
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  {s.priceOnRequest ? "A combinar" : formatCurrency(s.price)} · {formatDuration(s.durationMinutes)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={s.active}
                  onCheckedChange={(active) => {
                    void dataStore.saveService({ ...s, active }).then(
                      () => toast.success(active ? "Serviço ativado" : "Serviço desativado"),
                      () => toast.error("Não consegui atualizar o serviço."),
                    );
                  }}
                  aria-label={s.active ? "Desativar" : "Ativar"}
                />
                <Button size="sm" variant="outline" onClick={() => openEdit(s)}>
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
              {editing ? "Editar serviço" : "Novo serviço"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-xs text-[var(--color-primary)]">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea id="description" {...form.register("description")} />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="priceOnRequest"
                checked={priceOnRequest}
                onCheckedChange={(value) => form.setValue("priceOnRequest", value)}
              />
              <Label htmlFor="priceOnRequest">Preço a combinar</Label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="price">Preço</Label>
                <Input id="price" type="number" step="0.01" disabled={priceOnRequest} {...form.register("price")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="durationMinutes">Duração (min)</Label>
                <Input id="durationMinutes" type="number" {...form.register("durationMinutes")} />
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

      <section className="space-y-3 border-t border-[var(--color-border)] pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-medium">Adicionais</h2>
            <p className="text-sm text-[var(--color-muted-foreground)]">
              Acréscimos do serviço. Sem serviço marcado, vale para todos.
            </p>
          </div>
          <Button onClick={openNewOption}>
            <Plus className="h-4 w-4" />
            Novo adicional
          </Button>
        </div>

        {data.options.length === 0 ? (
          <EmptyState title="Nenhum adicional" />
        ) : (
          <ul className="space-y-2">
            {data.options.map((option) => (
              <li
                key={option.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-sm"
              >
                <div>
                  <p className="font-medium">
                    {option.name}{" "}
                    {!option.active && (
                      <span className="text-xs text-[var(--color-muted-foreground)]">(inativo)</span>
                    )}
                  </p>
                  <p className="text-sm text-[var(--color-muted-foreground)]">
                    +{formatCurrency(option.priceAdjustment)} · +
                    {formatDuration(option.durationAdjustmentMinutes)} ·{" "}
                    {option.serviceIds.length
                      ? data.services
                          .filter((service) => option.serviceIds.includes(service.id))
                          .map((service) => service.name)
                          .join(", ") || `${option.serviceIds.length} serviço(s)`
                      : "Todos os serviços"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={option.active}
                    onCheckedChange={(active) => {
                      void dataStore.saveOption({ ...option, active }).then(
                        () => toast.success(active ? "Ativado" : "Desativado"),
                        () => toast.error("Não consegui atualizar o adicional."),
                      );
                    }}
                    aria-label={option.active ? "Desativar adicional" : "Ativar adicional"}
                  />
                  <Button size="sm" variant="outline" onClick={() => openEditOption(option)}>
                    Editar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={optionOpen} onOpenChange={setOptionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {editingOption ? "Editar adicional" : "Novo adicional"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={optionForm.handleSubmit(onSubmitOption)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="option-name">Nome</Label>
              <Input id="option-name" {...optionForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="option-description">Descrição</Label>
              <Textarea id="option-description" {...optionForm.register("description")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="priceAdjustment">Acréscimo (R$)</Label>
                <Input id="priceAdjustment" type="number" {...optionForm.register("priceAdjustment")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="durationAdjustmentMinutes">Acréscimo (min)</Label>
                <Input
                  id="durationAdjustmentMinutes"
                  type="number"
                  {...optionForm.register("durationAdjustmentMinutes")}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Serviços relacionados (vazio = todos)</Label>
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-[var(--color-border)] p-3">
                {data.services.map((service) => (
                  <label key={service.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={serviceIds.includes(service.id)}
                      onCheckedChange={(checked) => {
                        optionForm.setValue(
                          "serviceIds",
                          checked ? [...serviceIds, service.id] : serviceIds.filter((id) => id !== service.id),
                        );
                      }}
                    />
                    {service.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={optionForm.watch("active")}
                onCheckedChange={(value) => optionForm.setValue("active", value)}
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
