import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { appendSheetRow, isSheetsConfigured } from "@/lib/sheets";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`connect:${ip}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many notes sent recently. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      age?: string | number;
      email?: string;
      message?: string;
      website?: string; // honeypot
    };

    // Honeypot check
    if (body.website && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true });
    }

    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim();
    const message = (body.message ?? "").trim();
    const ageRaw = body.age !== undefined && body.age !== "" ? Number(body.age) : null;

    if (!name || name.length < 2 || name.length > 100) {
      return NextResponse.json(
        { error: "Please enter your name (2–100 characters)." },
        { status: 400 }
      );
    }

    if (ageRaw !== null && (!Number.isInteger(ageRaw) || ageRaw < 5 || ageRaw > 120)) {
      return NextResponse.json(
        { error: "Age must be a whole number between 5 and 120." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (message.length < 10 || message.length > 1000) {
      return NextResponse.json(
        { error: "Message must be between 10 and 1000 characters." },
        { status: 400 }
      );
    }

    const timestamp = new Date().toISOString();

    if (isSheetsConfigured()) {
      await appendSheetRow("Messages", [
        timestamp,
        name,
        ageRaw ?? "",
        email,
        message,
        "NEW",
      ]);
    } else {
      // Local fallback log when Google Sheets env vars are not yet configured
      const dir = path.join(process.cwd(), ".data");
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, "messages.json");
      const existing = fs.existsSync(file)
        ? (JSON.parse(fs.readFileSync(file, "utf8")) as unknown[])
        : [];
      existing.push({ timestamp, name, age: ageRaw, email, message, status: "NEW" });
      fs.writeFileSync(file, JSON.stringify(existing, null, 2), "utf8");
      console.info("[connect:local-log]", { timestamp, name, email });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/connect]", err);
    return NextResponse.json(
      { error: "We couldn't deliver your note right now. Please try again." },
      { status: 500 }
    );
  }
}
