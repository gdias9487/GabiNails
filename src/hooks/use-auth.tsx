"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { BRAND } from "@/lib/brand";

/**
 * Auth desabilitada nesta versão do protótipo.
 * O painel abre direto sem e-mail/senha. Troque por autenticação real depois.
 */
const AuthContext = createContext<{
  isAuthenticated: boolean;
  email: string | null;
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
  ready: boolean;
} | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const value = useMemo(
    () => ({
      isAuthenticated: true,
      email: BRAND.email,
      login: () => ({ ok: true }),
      logout: () => {},
      ready: hydrated,
    }),
    [hydrated]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
