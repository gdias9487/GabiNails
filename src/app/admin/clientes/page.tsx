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
import { PaymentIcon } from "@/components/payment-icon";
import { StatusBadge } from "@/components/status-badge";
import { formatAppointmentAmount, formatCurrency, formatDateTime } from "@/lib/formatters";
import { formatPhoneBR } from "@/lib/utils";
import { EmptyState } from "@/components/ui-states";
import type { Appointment, Customer } from "@/types";

function WhenMark({ apt }: { apt: Appointment }) {
  return (
    <span className="inline-flex items-center gap-2">
      <PaymentIcon status={apt.status} chip />
      {formatDateTime(apt.startAt)}
    </span>
  );
}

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
        <div className="ui-table-wrap">
          <table className="ui-table min-w-[720px]">
            <thead>
              <tr>
                <th>Nome</th>
                <th>WhatsApp</th>
                <th>Atendimentos</th>
                <th>Último</th>
                <th>Próximo</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.customer.id}>
                  <td className="whitespace-nowrap">
                    <button
                      type="button"
                      className="ui-table-link text-left"
                      onClick={() => setSelected(row.customer)}
                    >
                      {row.customer.name}
                    </button>
                  </td>
                  <td className="whitespace-nowrap text-[var(--color-muted-foreground)]">
                    {formatPhoneBR(row.customer.phone)}
                  </td>
                  <td>{row.count}</td>
                  <td className="whitespace-nowrap text-[var(--color-muted-foreground)]">
                    {row.last ? <WhenMark apt={row.last} /> : "—"}
                  </td>
                  <td className="whitespace-nowrap text-[var(--color-muted-foreground)]">
                    {row.next ? <WhenMark apt={row.next} /> : "—"}
                  </td>
                  <td className="whitespace-nowrap">{formatCurrency(row.spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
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
                <p className="mb-2 text-sm font-medium">Histórico</p>
                <div className="ui-table-wrap max-h-72">
                  <table className="ui-table min-w-[36rem]">
                    <thead>
                      <tr>
                        <th>Serviço</th>
                        <th>Quando</th>
                        <th>Valor</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.history.map((apt) => {
                        const service = data.services.find((s) => s.id === apt.serviceId);
                        return (
                          <tr key={apt.id}>
                            <td className="font-medium">{service?.name ?? "—"}</td>
                            <td className="whitespace-nowrap">{formatDateTime(apt.startAt)}</td>
                            <td className="whitespace-nowrap">{formatAppointmentAmount(apt.totalPrice, service?.priceOnRequest)}</td>
                            <td>
                              <StatusBadge status={apt.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
