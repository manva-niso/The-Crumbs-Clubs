import { NextResponse } from "next/server";
import { createResetToken, findUserByEmail } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`forgot:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests. Please wait." }, { status: 429 });
  }

  try {
    const body = (await req.json()) as { email?: string };
    const email = (body.email ?? "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const user = await findUserByEmail(email);
    if (user) {
      const token = await createResetToken(email);
      const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
      await sendTransactionalEmail({
        to: email,
        subject: "Reset your password — The Crumbs Club",
        text: `Hi ${user.name},\n\nUse this link to reset your password (valid for 1 hour):\n${base}/?reset=${token}\n\nWarmly,\nThe Crumbs Club`,
      });
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email, a reset link has been sent.",
    });
  } catch (err) {
    console.error("[auth/forgot-password]", err);
    return NextResponse.json({ error: "Unable to process request." }, { status: 500 });
  }
}
