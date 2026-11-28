"use client";

import { useMemo, useState } from "react";
import { parseISO } from "date-fns";
import { useAppData } from "@/hooks/use-app-data";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/status-badge";
import { formatCurrency, formatDateTime } from "@/lib/formatters";
import { formatPhoneBR } from "@/lib/utils";
import { EmptyState } from "@/components/ui-states";
import type { Customer } from "@/types";

export default function ClientesPage() {
  const data = useAppData();
  const [selected, setSelected] = useState<Customer | null>(null);

  const rows = useMemo(() => {
    return data.customers
      .map((customer) => {
        const apts = data.appointments
          .filter((a) => a.customerId === customer.id)
          .sort(
            (a, b) =>
              parseISO(b.startAt).getTime() - parseISO(a.startAt).getTime()
          );
        const spent = apts
          .filter((a) => ["confirmed", "completed"].includes(a.status))
          .reduce((s, a) => s + a.totalPrice, 0);
        const past = apts.find((a) => parseISO(a.startAt) < new Date());
        const next = [...apts]
          .reverse()
          .find(
            (a) =>
              parseISO(a.startAt) >= new Date() &&
              ["confirmed", "pending_payment"].includes(a.status)
          );
        return {
          customer,
          count: apts.length,
          spent,
          last: past,
          next,
          history: apts,
        };
      })
      .sort((a, b) => a.customer.name.localeCompare(b.customer.name));
  }, [data.customers, data.appointments]);

  const detail = selected
    ? rows.find((r) => r.customer.id === selected.id)
    : null;

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-3xl font-medium">Clientes</h1>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          {rows.length} clientes cadastrados
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Nenhuma cliente ainda" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[#F8E5D7] shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-muted)]/50 text-xs uppercase tracking-wide text-[var(--color-muted-foreground)]">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">WhatsApp</th>
                <th className="px-4 py-3 font-medium">Atendimentos</th>
                <th className="px-4 py-3 font-medium">Último</th>
                <th className="px-4 py-3 font-medium">Próximo</th>
                <th className="px-4 py-3 font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {rows.map((row) => (
                <tr
                  key={row.customer.id}
                  className="cursor-pointer hover:bg-[var(--color-muted)]/40"
                  onClick={() => setSelected(row.customer)}
                >
                  <td className="px-4 py-3 font-medium">{row.customer.name}</td>
                  <td className="px-4 py-3 text-[var(--color-muted-foreground)]">
                    {formatPhoneBR(row.customer.phone)}
                  </td>
                  <td className="px-4 py-3">{row.count}</td>
                  <td className="px-4 py-3 text-[var(--color-muted-foreground)]">
                    {row.last ? formatDateTime(row.last.startAt) : "—"}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-muted-foreground)]">
                    {row.next ? formatDateTime(row.next.startAt) : "—"}
                  </td>
                  <td className="px-4 py-3">{formatCurrency(row.spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {selected?.name}
            </DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-4 text-sm">
              <p>
                WhatsApp: <strong>{formatPhoneBR(detail.customer.phone)}</strong>
              </p>
              <p>E-mail: {detail.customer.email || "—"}</p>
              <p>Total estimado: {formatCurrency(detail.spent)}</p>
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--color-muted-foreground)]">
                  Histórico
                </p>
                <ul className="max-h-64 space-y-2 overflow-y-auto">
                  {detail.history.map((apt) => {
                    const service = data.services.find((s) => s.id === apt.serviceId);
                    return (
                      <li
                        key={apt.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2"
                      >
                        <div>
                          <p className="font-medium">{service?.name}</p>
                          <p className="text-xs text-[var(--color-muted-foreground)]">
                            {formatDateTime(apt.startAt)} · {formatCurrency(apt.totalPrice)}
                          </p>
                        </div>
                        <StatusBadge status={apt.status} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
