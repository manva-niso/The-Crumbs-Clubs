import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getOrdersForEmail, syncOrderRowsToDb } from "@/lib/db";
import { isSheetsConfigured, readSheetTab } from "@/lib/sheets";

export async function GET() {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isSheetsConfigured()) {
    try {
      const rows = await readSheetTab("Orders");
      if (rows) await syncOrderRowsToDb(rows);
    } catch {
      // Fall back to existing DB state if Sheets is temporarily unreachable
    }
  }
  const orders = await getOrdersForEmail(email);
  return NextResponse.json({ orders });
}
