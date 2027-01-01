"use client";

import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, ChevronUp, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BookingCatalogPreview } from "@/components/admin/booking-catalog-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui-states";
import { useAppData } from "@/hooks/use-app-data";
import { categoryTone } from "@/lib/category-tone";
import { dataStore } from "@/lib/repositories/data-store";
import { generateId } from "@/lib/utils";
import { categoryFormSchema, type CategoryFormValues } from "@/schemas";
import type { ServiceCategory } from "@/types";

function sortCategories(categories: ServiceCategory[]) {
  return [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt"));
}

export default function CategoriasPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceCategory | null>(null);
  const [draftIds, setDraftIds] = useState<string[] | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const droppedRef = useRef(false);
  const draftIdsRef = useRef<string[] | null>(null);

  const savedCategories = useMemo(() => sortCategories(data.categories), [data.categories]);
  const categories = useMemo(() => {
    if (!draftIds) return savedCategories;
    const byId = new Map(savedCategories.map((category) => [category.id, category]));
    const ordered = draftIds.map((id) => byId.get(id)).filter((category): category is ServiceCategory => Boolean(category));
    const missing = savedCategories.filter((category) => !draftIds.includes(category.id));
    return [...ordered, ...missing];
  }, [draftIds, savedCategories]);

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
    const duplicate = savedCategories.some(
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
      sortOrder: editing?.sortOrder ?? (savedCategories.at(-1)?.sortOrder ?? -1) + 1,
    };
    try {
      await dataStore.saveCategory(category);
      toast.success(editing ? "Categoria atualizada" : "Categoria criada");
      setOpen(false);
    } catch {
      toast.error("Não consegui salvar a categoria.");
    }
  };

  const persistOrder = async (next: ServiceCategory[]) => {
    const nextIds = next.map((category) => category.id);
    draftIdsRef.current = nextIds;
    setDraftIds(nextIds);
    try {
      for (const [sortOrder, entry] of next.entries()) {
        if (entry.sortOrder !== sortOrder) await dataStore.saveCategory({ ...entry, sortOrder });
      }
      draftIdsRef.current = null;
      setDraftIds(null);
    } catch {
      draftIdsRef.current = null;
      setDraftIds(null);
      toast.error("Não consegui reordenar as categorias.");
    }
  };

  const moveCategory = async (category: ServiceCategory, direction: -1 | 1) => {
    const index = categories.findIndex((item) => item.id === category.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    await persistOrder(next);
  };

  const reorderById = (fromId: string, toId: string) => {
    if (fromId === toId) return categories;
    const next = [...categories];
    const from = next.findIndex((item) => item.id === fromId);
    const to = next.findIndex((item) => item.id === toId);
    if (from < 0 || to < 0) return categories;
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  };

  return (
    <div className="animate-fade-in space-y-6">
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

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="catalog-panel" aria-labelledby="categories-panel-title">
          <div className="mb-4">
            <h2 id="categories-panel-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
              Gerenciar categorias
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
              Arraste para reordenar. No teclado, use as setas ou os botões de subir e descer.
            </p>
          </div>

          {categories.length === 0 ? (
            <EmptyState title="Nenhuma categoria" />
          ) : (
            <ul className="space-y-3">
              {categories.map((category, index) => {
                const services = data.services.filter((service) => service.categoryId === category.id);
                return (
                  <li
                    key={category.id}
                    draggable
                    onDragStart={() => {
                      droppedRef.current = false;
                      setDraggingId(category.id);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (!draggingId || draggingId === category.id) return;
                      const nextIds = reorderById(draggingId, category.id).map((item) => item.id);
                      draftIdsRef.current = nextIds;
                      setDraftIds(nextIds);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      droppedRef.current = true;
                      setDraggingId(null);
                      const ids = draftIdsRef.current;
                      const next = ids
                        ? ids
                            .map((id) => savedCategories.find((item) => item.id === id))
                            .filter((item): item is ServiceCategory => Boolean(item))
                        : categories;
                      void persistOrder(next);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      if (!droppedRef.current) {
                        draftIdsRef.current = null;
                        setDraftIds(null);
                      }
                    }}
                    className="catalog-category"
                  >
                    <button
                      type="button"
                      className="catalog-grip"
                      aria-label={`Reordenar ${category.name}. Use as setas para cima e para baixo.`}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowUp") {
                          event.preventDefault();
                          void moveCategory(category, -1);
                        }
                        if (event.key === "ArrowDown") {
                          event.preventDefault();
                          void moveCategory(category, 1);
                        }
                      }}
                    >
                      <GripVertical className="h-4 w-4" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <p className="font-medium text-[var(--color-foreground)]">{category.name}</p>
                        <span className="text-xs text-[var(--color-muted-foreground)]">
                          {services.length} {services.length === 1 ? "serviço" : "serviços"}
                        </span>
                      </div>
                      {services.length ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {services.map((service) => (
                            <Badge key={service.id} className={categoryTone(category.id, index)}>
                              {service.name}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">Nenhum serviço nesta categoria</p>
                      )}
                    </div>
                    <div className="catalog-category-actions flex shrink-0 items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="catalog-icon-btn"
                        aria-label={`Subir ${category.name}`}
                        disabled={index === 0}
                        onClick={() => void moveCategory(category, -1)}
                      >
                        <ChevronUp className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="catalog-icon-btn"
                        aria-label={`Descer ${category.name}`}
                        disabled={index === categories.length - 1}
                        onClick={() => void moveCategory(category, 1)}
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="catalog-icon-btn" aria-label={`Editar ${category.name}`} onClick={() => openEdit(category)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="catalog-icon-btn"
                        aria-label={`Excluir ${category.name}`}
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
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="catalog-panel lg:sticky lg:top-6" aria-labelledby="categories-preview-title">
          <h2 id="categories-preview-title" className="sr-only">
            Prévia do agendamento
          </h2>
          <BookingCatalogPreview
            categories={categories.map((category, sortOrder) => ({ ...category, sortOrder }))}
            services={data.services}
          />
        </aside>
      </div>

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
