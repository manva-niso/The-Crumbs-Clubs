import React from "react";
import type { Metadata } from "next";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getCatalogue } from "@/lib/catalogue";
import { getSiteContent } from "@/lib/site-content";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const [authed, content, catalogue] = await Promise.all([
    isAdminAuthenticated(),
    getSiteContent(),
    getCatalogue(),
  ]);

  return (
    <AdminClient
      initialAuthed={authed}
      initialContent={content}
      spreadsheetId={process.env.GOOGLE_SHEETS_SPREADSHEET_ID || ""}
      catalogueCounts={{
        categories: catalogue.categories.length,
        items: catalogue.items.length,
        packs: catalogue.packs.length,
      }}
      integrations={{
        neonDb: Boolean(process.env.DATABASE_URL),
        neonS3: Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.S3_BUCKET),
        sheets: Boolean(process.env.GOOGLE_SHEETS_SPREADSHEET_ID),
        resendEmail: Boolean(process.env.RESEND_API_KEY),
        googleOAuth: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
      }}
    />
  );
}
