"use client";

import { useMemo } from "react";
import { useAppData } from "@/hooks/use-app-data";
import { formatCurrency } from "@/lib/formatters";

export default function FinanceiroPage() {
  const data = useAppData();

  const totals = useMemo(() => {
    const open = data.appointments.filter(
      (appointment) => !["cancelled", "no_show", "expired"].includes(appointment.status),
    );
    const total = open.reduce((sum, appointment) => sum + appointment.totalPrice, 0);
    const deposit = open.reduce((sum, appointment) => sum + appointment.depositAmount, 0);
    return { count: open.length, total, deposit, rest: Math.max(0, total - deposit) };
  }, [data.appointments]);

  const cards = [
    { label: "Agendamentos em aberto", value: String(totals.count) },
    { label: "Valor dos serviços", value: formatCurrency(totals.total) },
    { label: "Sinais", value: formatCurrency(totals.deposit) },
    { label: "A receber no atendimento", value: formatCurrency(totals.rest) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">Financeiro</h1>
        <p className="mt-2 text-sm text-[#6B5550]">
          Soma dos horários que ainda estão na agenda. Cancelados, ausentes e expirados ficam de fora.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="rounded-2xl bg-white px-5 py-4 shadow-[0_1px_2px_rgba(48,21,14,0.04)]">
            <p className="text-sm text-[#6B5550]">{card.label}</p>
            <p className="mt-2 font-display text-3xl leading-none text-[#3A2321]">{card.value}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
