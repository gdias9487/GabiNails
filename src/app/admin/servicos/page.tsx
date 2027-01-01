"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui-states";
import { useAppData } from "@/hooks/use-app-data";
import { categoryTone } from "@/lib/category-tone";
import { formatCurrency, formatDuration } from "@/lib/formatters";
import { dataStore } from "@/lib/repositories/data-store";
import { generateId } from "@/lib/utils";
import { serviceFormSchema, type ServiceFormValues } from "@/schemas";
import type { Service } from "@/types";

export default function ServicosPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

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

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt");
    return data.services.filter((service) => {
      const matchesName = !term || service.name.toLocaleLowerCase("pt").includes(term);
      const matchesCategory =
        categoryFilter === "all" ||
        (categoryFilter === "none" ? !service.categoryId : service.categoryId === categoryFilter);
      const matchesStatus =
        statusFilter === "all" || (statusFilter === "active" ? service.active : !service.active);
      return matchesName && matchesCategory && matchesStatus;
    });
  }, [categoryFilter, data.services, query, statusFilter]);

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

  const categoryName = (service: Service) =>
    categories.find((category) => category.id === service.categoryId)?.name ?? "Sem categoria";
  const categoryIndex = (service: Service) =>
    categories.findIndex((category) => category.id === service.categoryId);

  const priceLabel = (service: Service) => (service.priceOnRequest ? "A combinar" : formatCurrency(service.price));

  const toggleActive = (service: Service, active: boolean) => {
    void dataStore.saveService({ ...service, active }).then(
      () => toast.success(active ? "Serviço ativado" : "Serviço desativado"),
      () => toast.error("Não consegui atualizar o serviço."),
    );
  };

  return (
    <div className="animate-fade-in space-y-6">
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
        <section className="catalog-panel" aria-labelledby="services-panel-title">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 id="services-panel-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
                Catálogo
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                {filtered.length} {filtered.length === 1 ? "resultado" : "resultados"}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:w-[min(100%,42rem)]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted-foreground)]" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar por nome"
                  aria-label="Buscar serviço por nome"
                  className="pl-9"
                />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger aria-label="Filtrar por categoria">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as categorias</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="none">Sem categoria</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger aria-label="Filtrar por status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value="active">Ativos</SelectItem>
                  <SelectItem value="inactive">Inativos</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="Nenhum serviço encontrado" description="Ajuste a busca ou os filtros." />
          ) : (
            <>
              <div className="ui-table-wrap hidden md:block">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Serviço</th>
                      <th>Categoria</th>
                      <th>Duração</th>
                      <th>Preço</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((service) => (
                      <tr key={service.id}>
                        <td>
                          <p className="font-medium text-[var(--color-foreground)]">{service.name}</p>
                        </td>
                        <td>
                          <Badge className={categoryTone(service.categoryId, categoryIndex(service))}>{categoryName(service)}</Badge>
                        </td>
                        <td className="whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {formatDuration(service.durationMinutes)}
                        </td>
                        <td className="whitespace-nowrap font-medium text-[var(--color-primary)]">{priceLabel(service)}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={service.active}
                              onCheckedChange={(active) => toggleActive(service, active)}
                              aria-label={service.active ? `Desativar ${service.name}` : `Ativar ${service.name}`}
                            />
                            <span className="text-sm text-[var(--color-muted-foreground)]">
                              {service.active ? "Ativo" : "Inativo"}
                            </span>
                          </div>
                        </td>
                        <td>
                          <Button size="icon" variant="ghost" className="catalog-icon-btn" aria-label={`Editar ${service.name}`} onClick={() => openEdit(service)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="space-y-3 md:hidden">
                {filtered.map((service) => (
                  <li key={service.id} className="catalog-service-card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--color-foreground)]">{service.name}</p>
                        <p className="mt-1 font-medium text-[var(--color-primary)]">{priceLabel(service)}</p>
                      </div>
                      <Button size="icon" variant="ghost" className="catalog-icon-btn" aria-label={`Editar ${service.name}`} onClick={() => openEdit(service)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Badge className={categoryTone(service.categoryId, categoryIndex(service))}>{categoryName(service)}</Badge>
                      <span className="text-sm text-[var(--color-muted-foreground)]">{formatDuration(service.durationMinutes)}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-sm text-[var(--color-muted-foreground)]">{service.active ? "Ativo" : "Inativo"}</span>
                      <Switch
                        checked={service.active}
                        onCheckedChange={(active) => toggleActive(service, active)}
                        aria-label={service.active ? `Desativar ${service.name}` : `Ativar ${service.name}`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="catalog-drawer"
          style={{
            left: "auto",
            right: 0,
            top: 0,
            bottom: 0,
            transform: "none",
            translate: "none",
            width: "min(100vw, 28rem)",
            maxWidth: "none",
            height: "100dvh",
            maxHeight: "none",
            borderRadius: 0,
          }}
        >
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
