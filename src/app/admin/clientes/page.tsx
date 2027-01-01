"use client";

import { useMemo, useRef, useState } from "react";
import { MessageCircle, Search } from "lucide-react";
import { CustomerDrawer } from "@/components/admin/customer-drawer";
import { AppointmentStatusPill } from "@/components/admin/appointment-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/ui-states";
import { useAppData } from "@/hooks/use-app-data";
import { buildCustomerRecord, customerInitials } from "@/lib/customer-record";
import { formatCurrency, formatDateTime } from "@/lib/formatters";
import { formatCustomerPhone, localPhoneDigits, whatsappUrl } from "@/lib/utils";
import type { Customer } from "@/types";

export default function ClientesPage() {
  const data = useAppData();
  const [selected, setSelected] = useState<Customer | null>(null);
  const [query, setQuery] = useState("");
  const [futureFilter, setFutureFilter] = useState("all");
  const scrollY = useRef(0);

  const rows = useMemo(() => {
    return data.customers
      .map((customer) => buildCustomerRecord(customer, data.appointments))
      .sort((a, b) => a.customer.name.localeCompare(b.customer.name, "pt"));
  }, [data.customers, data.appointments]);

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt");
    const digits = localPhoneDigits(query);
    return rows.filter((row) => {
      const phone = localPhoneDigits(row.customer.phone);
      const matchesQuery =
        !term ||
        row.customer.name.toLocaleLowerCase("pt").includes(term) ||
        (row.customer.email ?? "").toLocaleLowerCase("pt").includes(term) ||
        (digits.length > 0 && phone.includes(digits));
      const matchesFuture =
        futureFilter === "all" || (futureFilter === "with" ? row.hasFuture : !row.hasFuture);
      return matchesQuery && matchesFuture;
    });
  }, [futureFilter, query, rows]);

  const detail = selected ? rows.find((row) => row.customer.id === selected.id) ?? null : null;

  const openRecord = (customer: Customer) => {
    scrollY.current = window.scrollY;
    setSelected(customer);
  };

  const closeRecord = (open: boolean) => {
    if (open) return;
    setSelected(null);
    requestAnimationFrame(() => window.scrollTo(0, scrollY.current));
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium">Clientes</h1>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          {rows.length} {rows.length === 1 ? "cliente cadastrada" : "clientes cadastradas"}
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Nenhuma cliente ainda" />
      ) : (
        <section className="catalog-panel" aria-labelledby="customers-panel-title">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 id="customers-panel-title" className="font-display text-xl font-medium text-[var(--color-primary)]">
                Cadastro
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                {filtered.length} {filtered.length === 1 ? "resultado" : "resultados"}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:w-[min(100%,32rem)]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted-foreground)]" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar nome, telefone ou e-mail"
                  aria-label="Buscar cliente por nome, telefone ou e-mail"
                  className="pl-9"
                />
              </div>
              <Select value={futureFilter} onValueChange={setFutureFilter}>
                <SelectTrigger aria-label="Filtrar por agendamento futuro">
                  <SelectValue placeholder="Agendamento futuro" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="with">Com agendamento futuro</SelectItem>
                  <SelectItem value="without">Sem agendamento futuro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="Nenhuma cliente encontrada" description="Ajuste a busca ou o filtro." />
          ) : (
            <>
              <div className="ui-table-wrap hidden md:block">
                <table className="ui-table customer-table">
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>WhatsApp</th>
                      <th>Atendimentos</th>
                      <th>Última visita</th>
                      <th>Próximo agendamento</th>
                      <th>Total</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => (
                      <tr
                        key={row.customer.id}
                        className="customer-row"
                        tabIndex={0}
                        onClick={() => openRecord(row.customer)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            openRecord(row.customer);
                          }
                        }}
                      >
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="customer-avatar" aria-hidden>
                              {customerInitials(row.customer.name)}
                            </span>
                            <span className="font-medium text-[var(--color-foreground)]">{row.customer.name}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {formatCustomerPhone(row.customer.phone)}
                        </td>
                        <td>
                          <p className="font-medium">{row.completedCount}</p>
                          <p className="text-xs text-[var(--color-muted-foreground)]">
                            {row.confirmedCount} confirmado{row.confirmedCount === 1 ? "" : "s"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {row.lastVisit ? (
                            <span className="inline-flex items-center gap-2">
                              <AppointmentStatusPill status={row.lastVisit.status} />
                              {formatDateTime(row.lastVisit.startAt)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {row.next ? (
                            <span className="inline-flex items-center gap-2">
                              <AppointmentStatusPill status={row.next.status} />
                              {formatDateTime(row.next.startAt)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <p className="whitespace-nowrap font-medium text-[var(--color-primary)]">{formatCurrency(row.received)}</p>
                          <p className="text-xs text-[var(--color-muted-foreground)]">Sinais recebidos</p>
                        </td>
                        <td>
                          <Button asChild size="sm" variant="outline" className="customer-whatsapp">
                            <a
                              href={whatsappUrl(row.customer.phone)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Abrir WhatsApp de ${row.customer.name}`}
                              onClick={(event) => event.stopPropagation()}
                            >
                              <MessageCircle className="h-4 w-4" />
                              WhatsApp
                            </a>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="space-y-3 md:hidden">
                {filtered.map((row) => (
                  <li key={row.customer.id}>
                    <button type="button" className="customer-card" onClick={() => openRecord(row.customer)}>
                      <div className="flex items-start gap-3">
                        <span className="customer-avatar" aria-hidden>
                          {customerInitials(row.customer.name)}
                        </span>
                        <div className="min-w-0 flex-1 text-left">
                          <p className="font-medium text-[var(--color-foreground)]">{row.customer.name}</p>
                          <p className="text-sm text-[var(--color-muted-foreground)]">{formatCustomerPhone(row.customer.phone)}</p>
                          <p className="mt-2 text-sm">
                            {row.completedCount} concluído{row.completedCount === 1 ? "" : "s"} · {formatCurrency(row.received)} em sinais
                          </p>
                          <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                            {row.next ? `Próximo: ${formatDateTime(row.next.startAt)}` : "Sem agendamento futuro"}
                          </p>
                        </div>
                      </div>
                    </button>
                    <div className="mt-2 flex justify-end">
                      <Button asChild size="sm" variant="outline" className="customer-whatsapp">
                        <a href={whatsappUrl(row.customer.phone)} target="_blank" rel="noreferrer">
                          <MessageCircle className="h-4 w-4" />
                          WhatsApp
                        </a>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <CustomerDrawer record={detail} data={data} open={Boolean(selected)} onOpenChange={closeRecord} />
    </div>
  );
}
