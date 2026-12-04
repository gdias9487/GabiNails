"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, adminSessionToken, isAdminSession, safeAdminPath } from "@/lib/admin-session";

const TWO_WEEKS = 60 * 60 * 24 * 14;

function passwordsMatch(input: string, expected: string) {
  const a = new TextEncoder().encode(input);
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

export async function requireAdmin() {
  const jar = await cookies();
  const ok = await isAdminSession(jar.get(ADMIN_COOKIE)?.value);
  if (!ok) throw new Error("Entre na área da profissional para continuar.");
}

export async function loginAdmin(password: string, nextPath: string) {
  const expected = process.env.ADMIN_PASSWORD;
  const token = await adminSessionToken();
  if (!expected || !token) {
    return { ok: false as const, error: "O acesso ainda não foi configurado." };
  }
  if (!passwordsMatch(password, expected)) {
    return { ok: false as const, error: "Senha incorreta." };
  }
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TWO_WEEKS,
  });
  redirect(safeAdminPath(nextPath));
}

export async function logoutAdmin() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  redirect("/admin/entrar");
}
