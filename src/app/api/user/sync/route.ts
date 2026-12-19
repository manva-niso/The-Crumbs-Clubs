import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { findUserByEmail, updateUserCartAndWishlist } from "@/lib/db";
import { TOKENS } from "@/config/tokens";
import type { CartEntry, WishlistEntry } from "@/lib/types";

function mergeCarts(server: CartEntry[], guest: CartEntry[]): CartEntry[] {
  const map = new Map<string, CartEntry>();
  for (const item of server) {
    map.set(item.id, { ...item });
  }
  for (const item of guest) {
    const existing = map.get(item.id);
    if (existing) {
      existing.quantity = Math.min(TOKENS.layout.maxCartQty, existing.quantity + item.quantity);
    } else {
      map.set(item.id, {
        ...item,
        quantity: Math.min(TOKENS.layout.maxCartQty, Math.max(1, item.quantity)),
      });
    }
  }
  return Array.from(map.values());
}

function mergeWishlists(server: WishlistEntry[], guest: WishlistEntry[]): WishlistEntry[] {
  const map = new Map<string, WishlistEntry>();
  for (const w of server) map.set(w.id, { ...w });
  for (const w of guest) {
    if (!map.has(w.id)) map.set(w.id, { ...w });
  }
  return Array.from(map.values());
}

export async function POST(req: Request) {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      cart?: CartEntry[];
      wishlist?: WishlistEntry[];
      mode?: "merge" | "replace";
    };

    const user = await findUserByEmail(email);
    const serverCart = user?.cart ?? [];
    const serverWishlist = user?.wishlist ?? [];
    const guestCart = Array.isArray(body.cart) ? body.cart : [];
    const guestWishlist = Array.isArray(body.wishlist) ? body.wishlist : [];

    const nextCart =
      body.mode === "replace" ? guestCart : mergeCarts(serverCart, guestCart);
    const nextWishlist =
      body.mode === "replace" ? guestWishlist : mergeWishlists(serverWishlist, guestWishlist);

    await updateUserCartAndWishlist(email, nextCart, nextWishlist);
    return NextResponse.json({ cart: nextCart, wishlist: nextWishlist });
  } catch (err) {
    console.error("[user/sync]", err);
    return NextResponse.json({ error: "Failed to sync user data." }, { status: 500 });
  }
}
