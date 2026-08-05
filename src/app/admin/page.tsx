"use client";

import { useMemo } from "react";
import {
  isSameDay,
  parseISO,
  startOfDay,
} from "date-fns";
import {
  CalendarCheck2,
  Clock3,
  DollarSign,
  Hourglass,
} from "lucide-react";
import { useAppData } from "@/hooks/use-app-data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatCurrency, formatTime } from "@/lib/formatters";
import Link from "next/link";

export default function AdminPage() {
  const data = useAppData();

  const todayStats = useMemo(() => {
    const today = startOfDay(new Date());
    const todays = data.appointments.filter((a) =>
      isSameDay(parseISO(a.startAt), today)
    );
    const confirmed = todays.filter((a) => a.status === "confirmed").length;
    const pending = todays.filter((a) => a.status === "pending_payment").length;
    const revenue = todays
      .filter((a) => ["confirmed", "completed", "pending_payment"].includes(a.status))
      .reduce((s, a) => s + a.totalPrice, 0);
    return {
      total: todays.length,
      confirmed,
      pending,
      revenue,
      list: todays.sort(
        (a, b) => parseISO(a.startAt).getTime() - parseISO(b.startAt).getTime()
      ),
    };
  }, [data.appointments]);

  const cards = [
    {
      label: "Atendimentos de hoje",
      value: todayStats.total,
      icon: CalendarCheck2,
    },
    {
      label: "Confirmados",
      value: todayStats.confirmed,
      icon: Clock3,
    },
    {
      label: "Aguardando pagamento",
      value: todayStats.pending,
      icon: Hourglass,
    },
    {
      label: "Receita prevista",
      value: formatCurrency(todayStats.revenue),
      icon: DollarSign,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium">Resumo do dia</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Visão rápida da agenda de hoje
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/agenda">Abrir agenda</Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[var(--color-muted-foreground)]">
                {card.label}
              </CardTitle>
              <card.icon className="h-4 w-4 text-[var(--color-primary)]" />
            </CardHeader>
            <CardContent>
              <p className="font-display text-3xl font-medium">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl">Agenda de hoje</CardTitle>
        </CardHeader>
        <CardContent>
          {todayStats.list.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-muted-foreground)]">
              Nenhum atendimento para hoje.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {todayStats.list.map((apt) => {
                const customer = data.customers.find((c) => c.id === apt.customerId);
                const service = data.services.find((s) => s.id === apt.serviceId);
                return (
                  <li
                    key={apt.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-medium">
                        {formatTime(apt.startAt)} · {customer?.name}
                      </p>
                      <p className="text-sm text-[var(--color-muted-foreground)]">
                        {service?.name} · {formatCurrency(apt.totalPrice)}
                      </p>
                    </div>
                    <StatusBadge status={apt.status} />
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
