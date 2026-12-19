"use client";

import React, { useCallback, useState } from "react";
import { TOKENS } from "@/config/tokens";
import type { Category, PackWithItems, ShopItem } from "@/lib/types";
import type { EditableSiteContent } from "@/lib/site-content";
import { HeroSection } from "@/components/landing/HeroSection";
import { AboutSection } from "@/components/landing/AboutSection";
import { PacksSection } from "@/components/landing/PacksSection";
import { ShopClient } from "@/components/shop/ShopClient";
import { ConnectSection } from "@/components/landing/ConnectSection";
import { FaqSection } from "@/components/landing/FaqSection";

export function LandingClient({
  packs,
  categories,
  items,
  contactEmail,
  instagram,
  announcementBanner,
  siteContent,
}: {
  packs: PackWithItems[];
  categories: Category[];
  items: ShopItem[];
  contactEmail?: string;
  instagram?: string;
  announcementBanner?: string;
  siteContent: EditableSiteContent;
}) {
  const [mascotBg, setMascotBg] = useState<string>(TOKENS.colors.mascotFrameBgFallback);

  const handleBgColorChange = useCallback((bg: string) => {
    setMascotBg(bg);
  }, []);

  return (
    <>
      {announcementBanner && (
        <div className="border-b border-[#D08F33]/30 bg-[#EFE6D8] px-4 py-2 text-center text-xs font-medium text-[#6E0C10]">
          {announcementBanner}
        </div>
      )}
      <HeroSection content={siteContent.hero} />
      <AboutSection onBgColorChange={handleBgColorChange} content={siteContent.about} />
      <PacksSection packs={packs} bgColor={mascotBg} content={siteContent.packs} />
      <ShopClient
        categories={categories}
        items={items}
        packs={packs}
        content={siteContent.shop}
      />
      <ConnectSection
        contactEmail={contactEmail}
        instagram={instagram}
        instagramUrl={siteContent.brand.instagramUrl}
        content={siteContent.connect}
      />
      <FaqSection faqs={siteContent.faqs} />
    </>
  );
}
