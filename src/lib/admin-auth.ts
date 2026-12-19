import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "crumbs_admin";

function getAdminSecret(): string {
  return process.env.ADMIN_PASSCODE || "";
}

function getSigningKey(): string {
  return process.env.AUTH_SECRET || "crumbs-admin-signing-key";
}

export function signAdminSession(): string {
  const payload = `admin:${Date.now()}`;
  const sig = crypto.createHmac("sha256", getSigningKey()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminCookieValue(val: string | undefined): boolean {
  if (!val || !getAdminSecret()) return false;
  const parts = val.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", getSigningKey()).update(payload).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return verifyAdminCookieValue(store.get(COOKIE_NAME)?.value);
}

export function checkPasscode(input: string): boolean {
  const expected = getAdminSecret();
  if (!expected || !input) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(input, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;
