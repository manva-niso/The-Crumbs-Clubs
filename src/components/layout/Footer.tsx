import React from "react";
import Link from "next/link";
import { SITE_CONFIG } from "@/config/site";

export function Footer({
  contactEmail,
  contactPhone,
  instagram,
  instagramUrl = SITE_CONFIG.placeholders.instagramUrl,
  brandName = SITE_CONFIG.brandName,
  tagline = SITE_CONFIG.tagline,
  logoRoundel = "/brand/logo-roundel.webp",
}: {
  contactEmail?: string;
  contactPhone?: string;
  instagram?: string;
  instagramUrl?: string;
  brandName?: string;
  tagline?: string;
  logoRoundel?: string;
}) {
  const emailDisplay = contactEmail || SITE_CONFIG.placeholders.contactEmail;
  const igDisplay = instagram || SITE_CONFIG.placeholders.instagramHandle;

  return (
    <footer className="border-t border-[#D08F33]/25 bg-[#6E0C10] text-[#FAF1DF]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Brand & Logo [PLACEHOLDER] */}
          <div>
            <div className="flex items-center gap-3">
              <img
                src={logoRoundel || "/brand/logo-roundel.webp"}
                alt={`${brandName} emblem`}
                className="h-12 w-12 rounded-full border border-[#D08F33]/60 object-cover"
              />
              <div>
                <p className="font-serif text-xl font-semibold">{brandName}</p>
              </div>
            </div>
            <p className="mt-3 max-w-xs text-sm text-[#FAF1DF]/80">
              {tagline} An imaginary book café delivered through paper.
            </p>
          </div>

          {/* Nav Links */}
          <div>
            <h2 className="font-serif text-sm font-semibold uppercase tracking-wider text-[#D08F33]">
              Explore
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {SITE_CONFIG.navLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-[32px] items-center text-[#FAF1DF]/90 hover:text-[#D08F33] hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/#faq"
                  className="inline-flex min-h-[32px] items-center text-[#FAF1DF]/90 hover:text-[#D08F33] hover:underline"
                >
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Policies [PLACEHOLDER] */}
          <div>
            <h2 className="font-serif text-sm font-semibold uppercase tracking-wider text-[#D08F33]">
              Café Counter
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#FAF1DF]/90">
              <li>
                <span className="text-[#DFA5A0]">Email: </span>
                <a
                  href={`mailto:${emailDisplay.replace(/\s*\[PLACEHOLDER\]/i, "")}`}
                  className="underline hover:text-[#D08F33]"
                >
                  {emailDisplay}
                </a>
              </li>
              {contactPhone && (
                <li>
                  <span className="text-[#DFA5A0]">Phone / WhatsApp: </span>
                  <a
                    href={`tel:${contactPhone.replace(/\s+/g, "")}`}
                    className="underline hover:text-[#D08F33]"
                  >
                    {contactPhone}
                  </a>
                </li>
              )}
              <li>
                <span className="text-[#DFA5A0]">Instagram: </span>
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-[#D08F33]"
                >
                  {igDisplay}
                </a>
              </li>
              <li className="pt-1">
                <Link
                  href="/policies"
                  className="inline-flex min-h-[32px] items-center text-[#FAF1DF]/90 underline hover:text-[#D08F33]"
                >
                  Shipping &amp; policies
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#FAF1DF]/15 pt-6 text-center text-xs text-[#FAF1DF]/70">
          © {new Date().getFullYear()} The Crumbs Club. Made with warm paper &amp; slow mornings.
        </div>
      </div>
    </footer>
  );
}
