"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Ban,
  BarChart3,
  CalendarDays,
  House,
  Layers,
  Menu,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { logoutAdmin } from "@/lib/admin-auth";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Resumo", icon: House, exact: true },
  { href: "/admin/agenda", label: "Agendamentos", icon: CalendarDays },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/servicos", label: "Serviços", icon: Layers },
  { href: "/admin/financeiro", label: "Financeiro", icon: BarChart3 },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
  { href: "/admin/adicionais", label: "Adicionais", icon: Sparkles },
  { href: "/admin/bloqueios", label: "Bloqueios", icon: Ban },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function close() {
    setOpen(false);
  }

  return (
    <div className="studio studio-app">
      <button
        type="button"
        className={cn("studio-side-backdrop", open && "open")}
        aria-label="Fechar menu"
        onClick={close}
      />

      <aside className={cn("studio-side", open && "open")}>
        <Link className="studio-logo" href="/admin/agenda" aria-label="Agendamentos" onClick={close}>
          <i>gabi barros</i>
          <span>nails.</span>
        </Link>

        <nav aria-label="Área da profissional">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn("studio-side-link", active && "is-active")}
                onClick={close}
              >
                <Icon aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="studio-side-foot">
          <Link href="/" onClick={close}>
            Ver o site
          </Link>
          <div className="studio-side-user">
            <span aria-hidden>A</span>
            <div>
              <strong>Administrador</strong>
              <small>Acesso gestor</small>
            </div>
            <form action={logoutAdmin}>
              <button type="submit">Sair</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="studio-stage">
        <header className="studio-side-top">
          <button
            type="button"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <Link className="studio-logo" href="/admin/agenda" aria-label="Agendamentos">
            <i>gabi barros</i>
            <span>nails.</span>
          </Link>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
