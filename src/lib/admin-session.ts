import { adminPasswordMaterial } from "@/lib/admin-password";

export const ADMIN_COOKIE = "gabi_nails_admin";

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Signed value of the current password. Changing the password invalidates old cookies. */
export async function adminSessionToken() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  const password = await adminPasswordMaterial();
  if (!secret || !password) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`gabi-admin:${password}`));
  return hex(signature);
}

export async function isAdminSession(value: string | undefined | null) {
  if (!value) return false;
  const expected = await adminSessionToken();
  if (!expected || expected.length !== value.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ value.charCodeAt(i);
  return diff === 0;
}

export function safeAdminPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/admin") || value.startsWith("//") || value.startsWith("/admin/entrar")) {
    return "/admin/agenda";
  }
  return value;
}
