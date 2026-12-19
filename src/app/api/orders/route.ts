import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getCatalogue } from "@/lib/catalogue";
import {
  getNextOrderNumber,
  getOrderByIdempotencyKey,
  saveOrderRecord,
} from "@/lib/db";
import { signOrderToken } from "@/lib/order-token";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { appendSheetRow, isSheetsConfigured } from "@/lib/sheets";
import { getShippingFee } from "@/lib/shipping";
import { TOKENS } from "@/config/tokens";
import type { CartEntry, OrderRecord } from "@/lib/types";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`orders:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many order attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      idempotencyKey?: string;
      honeypot?: string;
      name?: string;
      email?: string;
      phone?: string;
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      state?: string;
      pin?: string;
      notes?: string;
      items?: Array<{ id: string; kind: "item" | "pack"; quantity: number }>;
    };

    if (body.honeypot && body.honeypot.trim().length > 0) {
      return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
    }

    if (body.idempotencyKey) {
      const existing = await getOrderByIdempotencyKey(body.idempotencyKey);
      if (existing) {
        return NextResponse.json({
          order: existing,
          token: signOrderToken(existing.orderId),
          queued: false,
        });
      }
    }

    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim().toLowerCase();
    const phone = (body.phone ?? "").trim();
    const addressLine1 = (body.addressLine1 ?? "").trim();
    const addressLine2 = (body.addressLine2 ?? "").trim();
    const city = (body.city ?? "").trim();
    const state = (body.state ?? "").trim();
    const pin = (body.pin ?? "").trim();
    const notes = (body.notes ?? "").trim();

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Valid name and email are required." }, { status: 400 });
    }
    if (!phone || phone.replace(/\D/g, "").length < 8) {
      return NextResponse.json({ error: "Please enter a valid phone number." }, { status: 400 });
    }
    if (!addressLine1 || !city || !state || !/^\d{6}$/.test(pin)) {
      return NextResponse.json(
        { error: "Please enter a complete address with a 6-digit PIN code." },
        { status: 400 }
      );
    }

    const requested = Array.isArray(body.items) ? body.items : [];
    if (requested.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    // Re-validate prices and availability from server catalogue
    const catalogue = await getCatalogue();
    const itemMap = new Map(catalogue.items.map((i) => [i.id, i]));
    const packMap = new Map(catalogue.packs.map((p) => [p.id, p]));

    const validatedLines: OrderRecord["items"] = [];
    const cartForShipping: CartEntry[] = [];
    const unavailableNames: string[] = [];

    for (const reqItem of requested) {
      const qty = Math.min(TOKENS.layout.maxCartQty, Math.max(1, Math.floor(reqItem.quantity || 1)));
      if (reqItem.kind === "pack") {
        const pack = packMap.get(reqItem.id);
        if (!pack || !pack.active) {
          unavailableNames.push(reqItem.id);
          continue;
        }
        validatedLines.push({
          id: pack.id,
          kind: "pack",
          name: `${pack.name} (1 month)`,
          quantity: qty,
          unitPrice: pack.price,
          lineTotal: pack.price * qty,
        });
        cartForShipping.push({
          id: pack.id,
          kind: "pack",
          name: pack.name,
          price: pack.price,
          image_url: pack.image_url,
          quantity: qty,
        });
      } else {
        const item = itemMap.get(reqItem.id);
        if (!item || !item.active || !item.in_stock || item.price === null) {
          unavailableNames.push(item?.name ?? reqItem.id);
          continue;
        }
        validatedLines.push({
          id: item.id,
          kind: "item",
          name: item.name,
          quantity: qty,
          unitPrice: item.price,
          lineTotal: item.price * qty,
        });
        cartForShipping.push({
          id: item.id,
          kind: "item",
          name: item.name,
          price: item.price,
          image_url: item.image_url,
          quantity: qty,
        });
      }
    }

    if (validatedLines.length === 0) {
      return NextResponse.json(
        {
          error:
            "None of the items in your cart are currently available for checkout. Please review your cart.",
          unavailableNames,
        },
        { status: 400 }
      );
    }

    const subtotal = validatedLines.reduce((acc, l) => acc + l.lineTotal, 0);
    const shipping = getShippingFee(
      cartForShipping,
      { name, email, phone, addressLine1, addressLine2, city, state, pin },
      catalogue.settings.shipping_flat
    );
    const total = subtotal + shipping;

    const session = await auth();
    const num = await getNextOrderNumber();
    const year = new Date().getFullYear();
    const orderId = `CC-${year}-${String(num).padStart(4, "0")}`;
    const timestamp = new Date().toISOString();
    const fullAddress = [addressLine1, addressLine2, `${city}, ${state} - ${pin}`]
      .filter(Boolean)
      .join(", ");

    const order: OrderRecord = {
      orderId,
      timestamp,
      name,
      email,
      phone,
      address: fullAddress,
      items: validatedLines,
      subtotal,
      shipping,
      total,
      status: "PENDING_PAYMENT",
      notes,
      userId: (session?.user as { id?: string } | undefined)?.id,
      idempotencyKey: body.idempotencyKey,
    };

    await saveOrderRecord(order);

    let queued = false;
    if (isSheetsConfigured()) {
      try {
        await appendSheetRow("Orders", [
          timestamp,
          orderId,
          name,
          email,
          phone,
          fullAddress,
          JSON.stringify(validatedLines),
          subtotal,
          shipping,
          total,
          "PENDING_PAYMENT",
          "",
          notes,
        ]);
      } catch (sheetErr) {
        queued = true;
        console.error("[orders:sheet-append-failed]", { orderId, sheetErr });
      }
    }

    return NextResponse.json({
      order,
      token: signOrderToken(orderId),
      queued,
      upiId: catalogue.settings.upi_id,
    });
  } catch (err) {
    console.error("[api/orders]", err);
    return NextResponse.json(
      { error: "Unable to create your order right now. Please try again." },
      { status: 500 }
    );
  }
}
