import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getOrderById, listAllOrders, saveOrderRecord, syncOrderRowsToDb } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email";
import { isSheetsConfigured, readSheetTab, updateOrderRowInSheet } from "@/lib/sheets";
import type { OrderStatus } from "@/lib/types";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isSheetsConfigured()) {
    try {
      const rows = await readSheetTab("Orders");
      if (rows) await syncOrderRowsToDb(rows);
    } catch {
      // ignore transient sheets error
    }
  }
  const orders = await listAllOrders();
  return NextResponse.json({ orders });
}

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { orderId?: string; status?: OrderStatus };
    const orderId = (body.orderId ?? "").trim();
    const status = body.status;

    if (!orderId || !status) {
      return NextResponse.json({ error: "orderId and status are required." }, { status: 400 });
    }

    const existing = await getOrderById(orderId);
    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const updated = { ...existing, status };
    await saveOrderRecord(updated);

    if (isSheetsConfigured()) {
      await updateOrderRowInSheet(orderId, { status }).catch(() => {});
    }

    if (status === "PAID" && existing.status !== "PAID") {
      await sendTransactionalEmail({
        to: existing.email,
        subject: `Order ${existing.orderId} Confirmed — The Crumbs Club`,
        text: `Hi ${existing.name},\n\nWe've verified your payment of ₹${existing.total} for order ${existing.orderId}!\n\nItems:\n${existing.items
          .map((i) => `- ${i.name} × ${i.quantity} (₹${i.lineTotal})`)
          .join("\n")}\n\nWe'll pack your happy mail with love and share dispatch updates soon.\n\nWarmly,\nThe Crumbs Club`,
      });
    }

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    console.error("[api/admin/orders]", err);
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}

export async function POST() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  revalidateTag("catalogue", "max");
  return NextResponse.json({ ok: true, syncedAt: new Date().toISOString() });
}
