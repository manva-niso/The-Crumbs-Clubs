import crypto from "node:crypto";

function getSecret(): string {
  return process.env.ORDER_TOKEN_SECRET || "dev-only-order-token-secret";
}

export function signOrderToken(orderId: string): string {
  return crypto.createHmac("sha256", getSecret()).update(orderId).digest("hex");
}

export function verifyOrderToken(orderId: string, token: string): boolean {
  if (!orderId || !token) return false;
  const expected = signOrderToken(orderId);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(token, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
