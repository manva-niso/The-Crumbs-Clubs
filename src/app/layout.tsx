import type { Metadata } from "next";
import { Caveat, DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";
import { SITE_CONFIG } from "@/config/site";
import { getCatalogue } from "@/lib/catalogue";
import { getSiteContent } from "@/lib/site-content";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { LenisProvider } from "@/components/providers/LenisProvider";
import { Navbar } from "@/components/nav/Navbar";
import { Footer } from "@/components/layout/Footer";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${SITE_CONFIG.brandName} — ${SITE_CONFIG.tagline}`,
    template: `%s | ${SITE_CONFIG.brandName}`,
  },
  description: SITE_CONFIG.siteDescription,
  openGraph: {
    title: `${SITE_CONFIG.brandName} — ${SITE_CONFIG.tagline}`,
    description: SITE_CONFIG.siteDescription,
    images: ["/art/hero-cafe-glow.webp"],
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [catalogue, siteContent] = await Promise.all([getCatalogue(), getSiteContent()]);
  const googleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
  );

  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${caveat.variable} ${dmSans.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[#FAF1DF] text-[#2D1214]">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <StoreProvider>
          <LenisProvider>
            <Navbar
              shippingFlat={catalogue.settings.shipping_flat}
              googleEnabled={googleEnabled}
              brandName={siteContent.brand.brandName}
              logoRoundel={siteContent.brand.logoRoundel}
            />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer
              contactEmail={catalogue.settings.contact_email}
              contactPhone={catalogue.settings.contact_phone}
              instagram={catalogue.settings.instagram}
              instagramUrl={siteContent.brand.instagramUrl}
              brandName={siteContent.brand.brandName}
              tagline={siteContent.brand.tagline}
              logoRoundel={siteContent.brand.logoRoundel}
            />
          </LenisProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
