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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatDuration } from "@/lib/formatters";
import { generateId } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { serviceFormSchema, type ServiceFormValues } from "@/schemas";
import type { Service } from "@/types";
import { EmptyState } from "@/components/ui-states";

export default function ServicosPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);

  const categories = [...data.categories].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt"),
  );

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      name: "",
      description: "",
      price: 0,
      priceOnRequest: false,
      durationMinutes: 60,
      categoryId: "",
      active: true,
    },
  });

  const priceOnRequest = form.watch("priceOnRequest");

  const openNew = () => {
    setEditing(null);
    form.reset({
      name: "",
      description: "",
      price: 0,
      priceOnRequest: false,
      durationMinutes: 60,
      categoryId: categories[0]?.id ?? "",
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
      categoryId: service.categoryId ?? "",
      active: service.active,
    });
    setOpen(true);
  };

  const onSubmit = async (values: ServiceFormValues) => {
    const service: Service = {
      id: editing?.id ?? generateId("svc"),
      ...values,
      categoryId: values.categoryId,
    };
    try {
      await dataStore.saveService(service);
      toast.success(editing ? "Serviço atualizado" : "Serviço criado");
      setOpen(false);
    } catch {
      toast.error("Não consegui salvar o serviço no banco.");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium">Serviços</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Preço, duração e a categoria de cada atendimento.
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
                  {categories.find((category) => category.id === s.categoryId)?.name ?? "Sem categoria"} ·{" "}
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
              <Label htmlFor="categoryId">Categoria</Label>
              {categories.length === 0 ? (
                <p className="text-sm text-[var(--color-muted-foreground)]">Cria uma categoria antes de salvar o serviço.</p>
              ) : (
                <Select
                  value={form.watch("categoryId") || undefined}
                  onValueChange={(value) => form.setValue("categoryId", value, { shouldValidate: true })}
                >
                  <SelectTrigger id="categoryId">
                    <SelectValue placeholder="Escolhe a categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {form.formState.errors.categoryId && (
                <p className="text-xs text-[var(--color-primary)]">{form.formState.errors.categoryId.message}</p>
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
            <Button type="submit" className="w-full" disabled={categories.length === 0}>
              Salvar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
