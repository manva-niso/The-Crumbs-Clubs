import { NextResponse } from "next/server";
import {
  findDuplicatePaymentReference,
  getOrderById,
  saveOrderRecord,
} from "@/lib/db";
import { verifyOrderToken } from "@/lib/order-token";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isSheetsConfigured, updateOrderRowInSheet } from "@/lib/sheets";

export async function GET(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!verifyOrderToken(orderId, token)) {
    return NextResponse.json({ error: "Invalid or missing order token" }, { status: 403 });
  }

  const order = await getOrderById(orderId);
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ order });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`order-pay:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many attempts. Please wait." }, { status: 429 });
  }

  const { orderId } = await context.params;
  const body = (await req.json()) as {
    token?: string;
    paymentReference?: string;
  };

  if (!verifyOrderToken(orderId, body.token ?? "")) {
    return NextResponse.json({ error: "Invalid or missing order token" }, { status: 403 });
  }

  const order = await getOrderById(orderId);
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const ref = (body.paymentReference ?? "").trim();
  if (ref.length < 6 || ref.length > 400) {
    return NextResponse.json(
      { error: "Please enter a valid UPI transaction/reference ID." },
      { status: 400 }
    );
  }

  const duplicate = await findDuplicatePaymentReference(ref, orderId);
  const updatedStatus = "PAYMENT_SUBMITTED" as const;

  const updated = {
    ...order,
    status: updatedStatus,
    paymentReference: duplicate ? `${ref} [DUPLICATE_FLAG]` : ref,
  };

  await saveOrderRecord(updated);

  if (isSheetsConfigured()) {
    try {
      await updateOrderRowInSheet(orderId, {
        status: updatedStatus,
        paymentReference: updated.paymentReference,
      });
    } catch (err) {
      console.error("[orders:sheet-update-failed]", { orderId, err });
    }
  }

  return NextResponse.json({
    order: updated,
    duplicateFlagged: duplicate,
  });
}
