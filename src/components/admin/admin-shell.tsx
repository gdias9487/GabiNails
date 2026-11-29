"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Resumo", exact: true },
  { href: "/admin/agenda", label: "Agenda" },
  { href: "/admin/servicos", label: "Serviços" },
  { href: "/admin/adicionais", label: "Adicionais" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/bloqueios", label: "Bloqueios" },
  { href: "/admin/configuracoes", label: "Configurações" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function close() {
    setOpen(false);
  }

  return (
    <div className="studio">
      <div className="studio-bar">A agenda, os clientes e os serviços, num cantinho só seu</div>

      <header className="studio-header">
        <Link className="studio-logo" href="/admin" aria-label="Área da Gabi">
          <i>gabi barros</i>
          <span>nails.</span>
        </Link>

        <button
          className="studio-menu"
          type="button"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          aria-controls="studio-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Fechar" : "Menu"}
        </button>

        <nav id="studio-nav" className={cn("studio-nav", open && "open")} aria-label="Área da profissional">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={cn(active && "is-active")} onClick={close}>
                {item.label}
              </Link>
            );
          })}
          <Link href="/" onClick={close}>
            Ver o site
          </Link>
        </nav>
      </header>

      <main className="studio-main">{children}</main>
    </div>
  );
}
