"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarDays,
  Home,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  Sparkles,
  Users,
  Ban,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAppData } from "@/hooks/use-app-data";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const nav: {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}[] = [
  { href: "/admin", label: "Resumo", icon: LayoutDashboard, exact: true },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/admin/servicos", label: "Serviços", icon: Sparkles },
  { href: "/admin/adicionais", label: "Adicionais", icon: Package },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/bloqueios", label: "Bloqueios", icon: Ban },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
];

function AdminNavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-1 p-3">
      {nav.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active
                ? "bg-[var(--color-accent-soft)] text-[var(--color-primary)]"
                : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { settings } = useAppData();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[var(--color-background)]">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[var(--color-border)] bg-[#F8E5D7] lg:flex">
        <div className="border-b border-[var(--color-border)] px-5 py-5">
          <p className="font-display text-xl font-semibold leading-tight">
            {settings.businessName}
          </p>
          <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
            Painel administrativo
          </p>
        </div>
        <div className="flex-1 overflow-y-auto">
          <AdminNavLinks pathname={pathname} />
        </div>
        <div className="border-t border-[var(--color-border)] p-4">
          <Button asChild variant="ghost" size="sm" className="w-full justify-start">
            <Link href="/">
              <Home className="h-4 w-4" />
              Ver site público
            </Link>
          </Button>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Fechar menu"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute left-0 top-0 flex h-full w-72 flex-col bg-[#F8E5D7] shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-4">
              <p className="font-display text-lg font-semibold">{settings.businessName}</p>
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Fechar">
                <X className="h-5 w-5" />
              </Button>
            </div>
            <AdminNavLinks pathname={pathname} onNavigate={() => setOpen(false)} />
            <div className="mt-auto border-t border-[var(--color-border)] p-4">
              <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                <Link href="/" onClick={() => setOpen(false)}>
                  <Home className="h-4 w-4" />
                  Ver site público
                </Link>
              </Button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[#F8E5D7]/90 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <p className="text-sm font-medium">{settings.professionalName}</p>
              <p className="text-xs text-[var(--color-muted-foreground)]">Nail designer</p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="lg:hidden">
            <Link href="/">Site</Link>
          </Button>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
