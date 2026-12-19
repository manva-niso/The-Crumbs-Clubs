import React from "react";
import { getCatalogue } from "@/lib/catalogue";
import { getSiteContent } from "@/lib/site-content";
import { LandingClient } from "@/components/landing/LandingClient";

export const revalidate = 60;

export default async function HomePage() {
  const [catalogue, siteContent] = await Promise.all([
    getCatalogue(),
    getSiteContent(),
  ]);

  return (
    <LandingClient
      packs={catalogue.packs}
      categories={catalogue.categories}
      items={catalogue.items}
      contactEmail={catalogue.settings.contact_email}
      instagram={catalogue.settings.instagram}
      announcementBanner={catalogue.settings.announcement_banner}
      siteContent={siteContent}
    />
  );
}
