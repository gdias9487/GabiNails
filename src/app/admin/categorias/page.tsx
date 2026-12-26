"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generateId } from "@/lib/utils";
import { categoryFormSchema, type CategoryFormValues } from "@/schemas";
import type { ServiceCategory } from "@/types";
import { EmptyState } from "@/components/ui-states";

export default function CategoriasPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceCategory | null>(null);
  const categories = [...data.categories].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt"),
  );

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: "" },
  });

  const openNew = () => {
    setEditing(null);
    form.reset({ name: "" });
    setOpen(true);
  };

  const openEdit = (category: ServiceCategory) => {
    setEditing(category);
    form.reset({ name: category.name });
    setOpen(true);
  };

  const onSubmit = async (values: CategoryFormValues) => {
    const name = values.name.trim();
    const duplicate = categories.some(
      (category) =>
        category.id !== editing?.id && category.name.localeCompare(name, "pt", { sensitivity: "accent" }) === 0,
    );
    if (duplicate) {
      toast.error("Já existe uma categoria com esse nome.");
      return;
    }
    const category: ServiceCategory = {
      id: editing?.id ?? generateId("cat"),
      name,
      sortOrder: editing?.sortOrder ?? (categories.at(-1)?.sortOrder ?? -1) + 1,
    };
    try {
      await dataStore.saveCategory(category);
      toast.success(editing ? "Categoria atualizada" : "Categoria criada");
      setOpen(false);
    } catch {
      toast.error("Não consegui salvar a categoria.");
    }
  };

  const moveCategory = async (category: ServiceCategory, direction: -1 | 1) => {
    const index = categories.findIndex((item) => item.id === category.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    try {
      for (const [sortOrder, entry] of next.entries()) {
        if (entry.sortOrder !== sortOrder) await dataStore.saveCategory({ ...entry, sortOrder });
      }
    } catch {
      toast.error("Não consegui reordenar as categorias.");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium">Categorias</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            A ordem daqui é a ordem das seções no agendamento, como Gel e Manutenção.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Nova categoria
        </Button>
      </div>

      {categories.length === 0 ? (
        <EmptyState title="Nenhuma categoria" />
      ) : (
        <ul className="space-y-2">
          {categories.map((category, index) => {
            const services = data.services.filter((service) => service.categoryId === category.id);
            return (
              <li
                key={category.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-sm"
              >
                <div>
                  <p className="font-medium">{category.name}</p>
                  <p className="text-sm text-[var(--color-muted-foreground)]">
                    {services.length
                      ? services.map((service) => service.name).join(", ")
                      : "Nenhum serviço nesta categoria"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Subir ${category.name}`}
                    disabled={index === 0}
                    onClick={() => void moveCategory(category, -1)}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Descer ${category.name}`}
                    disabled={index === categories.length - 1}
                    onClick={() => void moveCategory(category, 1)}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openEdit(category)}>
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const message = services.length
                        ? `Excluir ${category.name}? Os serviços dela ficam sem categoria.`
                        : `Excluir ${category.name}?`;
                      if (!window.confirm(message)) return;
                      void dataStore.deleteCategory(category.id).then(
                        () => toast.success("Categoria excluída"),
                        () => toast.error("Não consegui excluir a categoria."),
                      );
                    }}
                  >
                    Excluir
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{editing ? "Editar categoria" : "Nova categoria"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="category-name">Nome</Label>
              <Input id="category-name" {...form.register("name")} placeholder="Gel" />
              {form.formState.errors.name && (
                <p className="text-xs text-[var(--color-primary)]">{form.formState.errors.name.message}</p>
              )}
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
