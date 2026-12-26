"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { studioSettings } from "@/db/schema";
import { currentPasswordMatches, hashAdminPassword } from "@/lib/admin-password";
import { ADMIN_COOKIE, adminSessionToken, isAdminSession, safeAdminPath } from "@/lib/admin-session";

const TWO_WEEKS = 60 * 60 * 24 * 14;

async function setAdminCookie(token: string) {
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TWO_WEEKS,
  });
}

export async function requireAdmin() {
  const jar = await cookies();
  const ok = await isAdminSession(jar.get(ADMIN_COOKIE)?.value);
  if (!ok) throw new Error("Entre na área da profissional para continuar.");
}

export async function loginAdmin(password: string, nextPath: string) {
  const token = await adminSessionToken();
  if (!token) {
    return { ok: false as const, error: "O acesso ainda não foi configurado." };
  }
  if (!(await currentPasswordMatches(password))) {
    return { ok: false as const, error: "Senha incorreta." };
  }
  await setAdminCookie(token);
  redirect(safeAdminPath(nextPath));
}

export async function changeAdminPassword(current: string, next: string, confirm: string) {
  await requireAdmin();
  const currentPassword = current ?? "";
  const nextPassword = next ?? "";
  const confirmation = confirm ?? "";
  if (!(await currentPasswordMatches(currentPassword))) {
    return { ok: false as const, error: "A senha atual não confere." };
  }
  if (nextPassword.length < 8) {
    return { ok: false as const, error: "A nova senha precisa ter pelo menos 8 caracteres." };
  }
  if (nextPassword !== confirmation) {
    return { ok: false as const, error: "As senhas não coincidem." };
  }
  await getDb()
    .update(studioSettings)
    .set({ adminPasswordHash: await hashAdminPassword(nextPassword), updatedAt: new Date() })
    .where(eq(studioSettings.id, 1));
  const token = await adminSessionToken();
  if (!token) {
    return { ok: false as const, error: "O acesso ainda não foi configurado." };
  }
  await setAdminCookie(token);
  return { ok: true as const };
}

export async function logoutAdmin() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  redirect("/admin/entrar");
}
