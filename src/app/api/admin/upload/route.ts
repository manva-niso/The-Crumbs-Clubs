import { NextResponse } from "next/server";
import crypto from "node:crypto";
import sharp from "sharp";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { deleteMediaAsset, listMediaAssets, saveMediaAsset } from "@/lib/db";
import { deleteObjectFromS3, isS3Configured, uploadPaymentProof } from "@/lib/s3";

const MAX_BYTES = 12 * 1024 * 1024; // 12 MB raw input before normalization

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const assets = await listMediaAssets();
  return NextResponse.json({ assets });
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isS3Configured()) {
    return NextResponse.json({ error: "S3 storage is not configured." }, { status: 503 });
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    const preset = String(form.get("preset") ?? "product"); // "product" (square 800x800) | "banner" (max 1600x1200)

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "Only image files are supported." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be under 12 MB." }, { status: 400 });
    }

    const inputBuf = Buffer.from(await file.arrayBuffer());

    // Normalize every uploaded image: auto-orient via EXIF, consistent sizing, WebP q=85
    let pipeline = sharp(inputBuf).rotate();
    if (preset === "product") {
      pipeline = pipeline.resize({
        width: 800,
        height: 800,
        fit: "contain",
        background: { r: 250, g: 241, b: 223, alpha: 1 },
      });
    } else {
      pipeline = pipeline.resize({
        width: 1600,
        height: 1200,
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    const { data: webpBuf, info } = await pipeline
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.[^.]+$/, "");
    const key = `media/${Date.now()}-${safeName}.webp`;
    const url = await uploadPaymentProof({
      key,
      body: webpBuf,
      contentType: "image/webp",
    });

    if (!url) {
      return NextResponse.json({ error: "Failed to upload to S3." }, { status: 500 });
    }

    const asset = {
      id: crypto.randomUUID(),
      key,
      url,
      originalName: file.name,
      width: info.width,
      height: info.height,
      createdAt: new Date().toISOString(),
    };
    await saveMediaAsset(asset);

    return NextResponse.json({ ok: true, asset });
  } catch (err) {
    console.error("[api/admin/upload]", err);
    return NextResponse.json(
      { error: "Could not process that image format. Please try PNG, JPG, or WebP." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = new URL(req.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Missing asset id." }, { status: 400 });
  }
  const key = await deleteMediaAsset(id);
  if (key) {
    await deleteObjectFromS3(key);
  }
  return NextResponse.json({ ok: true });
}
