import { unstable_cache } from "next/cache";
import { SITE_CONFIG, type FaqItem } from "@/config/site";
import { getSiteContentOverrides } from "@/lib/db";

export interface PolicyItem {
  id: string;
  title: string;
  body: string;
}

export interface EditableSiteContent {
  hero: {
    headline: string;
    writeUp: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
    backdropImage: string;
  };
  about: {
    eyebrow: string;
    heading: string;
    paragraphs: string[];
    signature: string;
  };
  packs: {
    heading: string;
    subheading: string;
    footnote: string;
    shopCtaLabel: string;
  };
  shop: {
    eyebrow: string;
    heading: string;
    desktopHint: string;
    mobileHint: string;
    sceneImage: string;
  };
  connect: {
    heading: string;
    subheading: string;
    successMessage: string;
  };
  brand: {
    logoRoundel: string;
    brandName: string;
    tagline: string;
    instagramUrl: string;
  };
  faqs: FaqItem[];
  policies: PolicyItem[];
}

export const DEFAULT_SITE_CONTENT: EditableSiteContent = {
  hero: {
    headline: SITE_CONFIG.hero.headline,
    writeUp: SITE_CONFIG.hero.writeUp,
    primaryCtaLabel: SITE_CONFIG.hero.primaryCta.label,
    secondaryCtaLabel: SITE_CONFIG.hero.secondaryCta.label,
    backdropImage: "/art/hero-cafe-glow.webp",
  },
  about: {
    eyebrow: SITE_CONFIG.about.eyebrow,
    heading: SITE_CONFIG.about.heading,
    paragraphs: [...SITE_CONFIG.about.paragraphs],
    signature: SITE_CONFIG.about.signature,
  },
  packs: {
    heading: SITE_CONFIG.packs.heading,
    subheading: SITE_CONFIG.packs.subheading,
    footnote: SITE_CONFIG.packs.footnote,
    shopCtaLabel: SITE_CONFIG.packs.shopCtaLabel,
  },
  shop: {
    eyebrow: "The Paper Counter",
    heading: "Individual Café Goodies",
    desktopHint: "Click any item on the café table to lift it up and browse what’s available.",
    mobileHint: "Tap any category card below to browse individual prints, stickers & paper ephemera.",
    sceneImage: "/art/shop-scene.webp",
  },
  connect: {
    heading: SITE_CONFIG.connect.heading,
    subheading: SITE_CONFIG.connect.subheading,
    successMessage: SITE_CONFIG.connect.successMessage,
  },
  brand: {
    logoRoundel: "/brand/logo-roundel.webp",
    brandName: SITE_CONFIG.brandName,
    tagline: SITE_CONFIG.tagline,
    instagramUrl: SITE_CONFIG.placeholders.instagramUrl,
  },
  faqs: [...SITE_CONFIG.faqs],
  policies: [
    {
      id: "shipping",
      title: "Shipping",
      body: SITE_CONFIG.placeholders.shippingPolicyText,
    },
    {
      id: "one-month",
      title: "One-Month Orders (No Auto-Renew)",
      body: "Every monthly pack is a single one-month order. We never charge your account automatically.",
    },
    {
      id: "damaged",
      title: "Damaged or Missing Parcels",
      body: "If your happy mail arrives damaged or goes missing in transit, please reach out via the Connect form or email with your Order ID.",
    },
  ],
};

async function loadSiteContent(): Promise<EditableSiteContent> {
  try {
    const saved = await getSiteContentOverrides();
    if (!saved) return DEFAULT_SITE_CONTENT;
    return {
      hero: { ...DEFAULT_SITE_CONTENT.hero, ...(saved.hero ?? {}) },
      about: { ...DEFAULT_SITE_CONTENT.about, ...(saved.about ?? {}) },
      packs: { ...DEFAULT_SITE_CONTENT.packs, ...(saved.packs ?? {}) },
      shop: { ...DEFAULT_SITE_CONTENT.shop, ...(saved.shop ?? {}) },
      connect: { ...DEFAULT_SITE_CONTENT.connect, ...(saved.connect ?? {}) },
      brand: { ...DEFAULT_SITE_CONTENT.brand, ...(saved.brand ?? {}) },
      faqs: Array.isArray(saved.faqs) && saved.faqs.length > 0 ? saved.faqs : DEFAULT_SITE_CONTENT.faqs,
      policies:
        Array.isArray(saved.policies) && saved.policies.length > 0
          ? saved.policies
          : DEFAULT_SITE_CONTENT.policies,
    };
  } catch (err) {
    console.error("[site-content] fallback to defaults:", err);
    return DEFAULT_SITE_CONTENT;
  }
}

export const getSiteContent = unstable_cache(loadSiteContent, ["crumbs-site-content-v1"], {
  revalidate: 300,
  tags: ["site-content"],
});
