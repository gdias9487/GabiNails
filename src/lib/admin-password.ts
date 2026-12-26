import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { studioSettings } from "@/db/schema";

const scryptAsync = promisify(scrypt);
const KEY_LEN = 32;

export function passwordsMatch(input: string, expected: string) {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function hashAdminPassword(password: string) {
  const salt = randomBytes(16);
  const key = (await scryptAsync(password, salt, KEY_LEN)) as Buffer;
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyAdminPassword(password: string, stored: string) {
  const [kind, saltB64, keyB64] = stored.split("$");
  if (kind !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const salt = Buffer.from(saltB64, "base64");
  if (expected.length === 0 || salt.length === 0) return false;
  const key = (await scryptAsync(password, salt, expected.length)) as Buffer;
  if (key.length !== expected.length) return false;
  return timingSafeEqual(key, expected);
}

/** Hash saved from the panel. Empty until the password is changed there. */
export async function readAdminPasswordHash() {
  if (!process.env.DATABASE_URL) return null;
  try {
    const [row] = await getDb()
      .select({ hash: studioSettings.adminPasswordHash })
      .from(studioSettings)
      .where(eq(studioSettings.id, 1))
      .limit(1);
    return row?.hash || null;
  } catch {
    return null;
  }
}

export async function adminPasswordMaterial() {
  const hash = await readAdminPasswordHash();
  if (hash) return hash;
  return process.env.ADMIN_PASSWORD || null;
}

export async function currentPasswordMatches(password: string) {
  const hash = await readAdminPasswordHash();
  if (hash) return verifyAdminPassword(password, hash);
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return passwordsMatch(password, expected);
}
