import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { saveSiteContentOverrides } from "@/lib/db";
import { getSiteContent } from "@/lib/site-content";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const content = await getSiteContent();
  return NextResponse.json({ content });
}

export async function PUT(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { content?: Record<string, unknown> };
    if (!body.content || typeof body.content !== "object") {
      return NextResponse.json({ error: "Invalid content payload." }, { status: 400 });
    }

    await saveSiteContentOverrides(body.content);
    revalidateTag("site-content", "max");
    const updated = await getSiteContent();
    return NextResponse.json({ ok: true, content: updated });
  } catch (err) {
    console.error("[api/admin/content]", err);
    return NextResponse.json({ error: "Failed to save site content." }, { status: 500 });
  }
}
