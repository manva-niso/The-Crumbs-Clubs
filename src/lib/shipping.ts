import type { CartEntry, ShippingAddress } from "@/lib/types";

/**
 * Single shipping calculation stub [CONFIG].
 * All UI, checkout totals, and order records call this function so real
 * weight/zone rates can be plugged in later with zero refactor.
 */
export function getShippingFee(
  _cart: CartEntry[],
  _address?: Partial<ShippingAddress>,
  shippingFlatSetting = 0
): number {
  const parsed = Number(shippingFlatSetting);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed);
}

export function formatShippingLabel(fee: number): string {
  if (fee <= 0) {
    return "Shipping: calculated later [PLACEHOLDER]";
  }
  return `₹${fee.toLocaleString("en-IN")}`;
}
