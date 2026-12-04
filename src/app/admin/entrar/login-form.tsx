"use client";

import { useState, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { loginAdmin } from "@/lib/admin-auth";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    try {
      const result = await loginAdmin(password, nextPath);
      if (result?.ok === false) setError(result.error);
    } catch (caught) {
      unstable_rethrow(caught);
      setError("Não consegui entrar agora.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="studio-gate-form" onSubmit={onSubmit}>
      <label htmlFor="password">Senha</label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
      />
      {error ? <p className="studio-gate-error">{error}</p> : null}
      <button className="studio-gate-submit" type="submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
