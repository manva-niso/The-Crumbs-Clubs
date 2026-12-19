import { NextResponse } from "next/server";
import { verifyOrderToken } from "@/lib/order-token";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isS3Configured, uploadPaymentProof } from "@/lib/s3";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`upload:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many uploads. Please wait." }, { status: 429 });
  }

  if (!isS3Configured()) {
    return NextResponse.json({ error: "Storage is not configured." }, { status: 503 });
  }

  try {
    const form = await req.formData();
    const orderId = String(form.get("orderId") ?? "");
    const token = String(form.get("token") ?? "");
    const file = form.get("file");

    if (!verifyOrderToken(orderId, token)) {
      return NextResponse.json({ error: "Invalid order token." }, { status: 403 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only PNG, JPG, or WebP screenshots are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File must be under 5 MB." }, { status: 400 });
    }

    const ext = file.type.split("/")[1] || "png";
    const key = `payment-proofs/${orderId}-${Date.now()}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    const url = await uploadPaymentProof({ key, body: buf, contentType: file.type });

    return NextResponse.json({ ok: true, url, key });
  } catch (err) {
    console.error("[api/upload]", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
