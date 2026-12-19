"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, X } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { TOKENS } from "@/config/tokens";
import { useStore } from "@/components/providers/StoreProvider";
import { FocusTrapModal } from "@/components/ui/FocusTrapModal";
import { SafeImg } from "@/components/ui/SafeImg";
import type { EditableSiteContent } from "@/lib/site-content";
import type { PackWithItems } from "@/lib/types";

export function PacksSection({
  packs,
  bgColor = TOKENS.colors.mascotFrameBgFallback,
  content,
}: {
  packs: PackWithItems[];
  bgColor?: string;
  content?: EditableSiteContent["packs"];
}) {
  const heading = content?.heading ?? SITE_CONFIG.packs.heading;
  const subheading = content?.subheading ?? SITE_CONFIG.packs.subheading;
  const footnote = content?.footnote ?? SITE_CONFIG.packs.footnote;
  const shopCtaLabel = content?.shopCtaLabel ?? SITE_CONFIG.packs.shopCtaLabel;
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const [selectedPack, setSelectedPack] = useState<PackWithItems | null>(null);
  const [debugMenu, setDebugMenu] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("debug") === "menu") setDebugMenu(true);
  }, []);

  const rect = TOKENS.layout.menuRect;

  const renderPackRow = (pack: PackWithItems, compact = false) => {
    const inclusionsSummary = pack.items.map((i) => i.item_label).join(" · ");
    return (
      <li key={pack.id} className={compact && packs.length <= 3 ? "flex flex-1" : compact ? "shrink-0" : ""}>
        <button
          type="button"
          onClick={() => setSelectedPack(pack)}
          className={`group flex w-full items-center gap-4 rounded-2xl border border-[#6E0C10]/15 bg-[#FAF1DF]/95 text-left transition-colors hover:border-[#6E0C10]/45 hover:bg-white ${
            compact ? "h-full p-3.5 lg:p-5" : "p-4"
          }`}
        >
          <SafeImg
            src={pack.image_url}
            fallback="/placeholders/pack-placeholder.svg"
            alt={`${pack.name} pack`}
            className={`shrink-0 rounded-xl border border-[#6E0C10]/15 object-cover bg-[#FAF1DF] ${
              compact ? "h-16 w-20 lg:h-24 lg:w-24" : "h-16 w-20"
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`font-serif font-bold text-[#6E0C10] ${
                  compact ? "text-lg lg:text-2xl" : "text-base"
                }`}
              >
                {pack.name}
              </span>
              <span
                aria-hidden="true"
                className="hidden flex-1 border-b border-dotted border-[#6E0C10]/35 sm:block"
              />
              <span
                className={`shrink-0 font-bold text-[#6E0C10] ${
                  compact ? "text-lg lg:text-2xl" : "text-base"
                }`}
              >
                ₹{pack.price.toLocaleString("en-IN")}
              </span>
            </div>
            <p className="mt-1 text-xs italic text-[#85150F] lg:text-base">{pack.tagline}</p>
            <p className="mt-1 line-clamp-2 text-xs text-[#6B4C4E] lg:text-sm">
              {inclusionsSummary}
            </p>
            <span className="mt-1.5 inline-block text-xs font-semibold text-[#6E0C10] underline group-hover:text-[#85150F] lg:text-sm">
              View inside →
            </span>
          </div>
        </button>
      </li>
    );
  };

  return (
    <section
      id="packs"
      style={{ backgroundColor: bgColor }}
      className="relative overflow-hidden py-14 text-[#FAF1DF] sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 text-center">
          <p className="font-script text-2xl text-[#DFA5A0]">Monthly Happy Mail</p>
          <h2 className="mt-1 font-serif text-3xl font-bold text-[#FAF1DF] sm:text-4xl">
            {heading}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[#FAF1DF]/85">
            {subheading}
          </p>
        </div>

        {/* Static Mascot Presenting Menu + Desktop Menu Board Overlay */}
        <div className="relative mx-auto max-w-6xl">
          <div className="relative aspect-square w-full overflow-hidden rounded-3xl">
            <img
              src="/mascot/presenting-menu.webp"
              alt="The Crumbs Club mascot presenting the monthly menu board"
              className="h-full w-full object-contain object-top"
            />

            {/* Desktop live HTML menu positioned inside the blank board */}
            <div
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.w * 100}%`,
                height: `${rect.h * 100}%`,
                transform: `rotate(${rect.rotateDeg}deg)`,
              }}
              className={`absolute hidden flex-col justify-between p-2 md:flex ${
                debugMenu ? "border-2 border-dashed border-cyan-400 bg-cyan-400/10" : ""
              }`}
            >
              {debugMenu && (
                <span className="absolute -top-6 left-0 rounded bg-cyan-900 px-1.5 py-0.5 text-[10px] text-white">
                  menuRect: x={rect.x} y={rect.y} w={rect.w} h={rect.h}
                </span>
              )}
              <ul
                data-lenis-prevent
                className={`flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain pr-1 lg:gap-3.5 ${
                  packs.length <= 3 ? "justify-between" : ""
                }`}
              >
                {packs.map((pack) => renderPackRow(pack, true))}
              </ul>
              <p className="pt-2 text-center text-xs font-medium text-[#6E0C10]">
                {footnote}
              </p>
            </div>
          </div>

          {/* Mobile / small screen fit-rule fallback: cream panel directly beneath mascot */}
          <div className="mt-4 rounded-2xl border-2 border-[#D08F33]/50 bg-[#FAF1DF] p-4 text-[#2D1214] shadow-xl md:hidden">
            <ul className="space-y-3">
              {packs.slice(0, 6).map((pack) => renderPackRow(pack, false))}
            </ul>
            <p className="mt-3 text-center text-xs text-[#6B4C4E]">
              {footnote}
            </p>
          </div>
        </div>

        {/* Bottom CTA to Shop */}
        <div className="mt-10 text-center">
          <Link
            href={SITE_CONFIG.packs.shopCtaHref}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-[#FAF1DF] bg-[#FAF1DF] px-7 py-3 text-sm font-semibold text-[#6E0C10] shadow-md transition-colors hover:bg-[#EFE6D8]"
          >
            {shopCtaLabel}
          </Link>
        </div>
      </div>

      {/* Pack detail popup */}
      <FocusTrapModal
        open={selectedPack !== null}
        onClose={() => setSelectedPack(null)}
        ariaLabel={selectedPack ? `${selectedPack.name} details` : "Pack details"}
        backdropClassName="bg-black/55 items-center justify-center p-4"
        containerClassName="relative max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#6E0C10]/20 bg-[#FAF1DF] p-6 text-[#2D1214] shadow-2xl"
      >
        {selectedPack && (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-[#6E0C10]/15 pb-4">
              <div>
                <span className="inline-block rounded-full bg-[#DFA5A0]/35 px-3 py-0.5 text-xs font-semibold text-[#6E0C10]">
                  1 month · No auto-renew
                </span>
                <h3 className="mt-2 font-serif text-2xl font-bold text-[#6E0C10]">
                  {selectedPack.name}
                </h3>
                <p className="text-sm italic text-[#85150F]">{selectedPack.tagline}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPack(null)}
                aria-label="Close pack details"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#6E0C10] hover:bg-[#6E0C10]/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B4C4E]">
                What’s inside your envelope
              </p>
              <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {selectedPack.items.map((pi, idx) => (
                  <li
                    key={`${pi.pack_id}-${idx}`}
                    className="flex items-center gap-3 rounded-xl border border-[#6E0C10]/15 bg-[#EFE6D8]/70 p-2.5"
                  >
                    <SafeImg
                      src={pi.photo_url}
                      alt={pi.item_label}
                      className="h-12 w-12 shrink-0 rounded-lg border border-[#6E0C10]/10 object-cover bg-[#FAF1DF]"
                    />
                    <span className="text-sm font-medium text-[#2D1214]">{pi.item_label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#6E0C10]/15 pt-4">
              <div>
                <p className="text-2xl font-bold text-[#6E0C10]">
                  ₹{selectedPack.price.toLocaleString("en-IN")}
                </p>
                <p className="text-xs text-[#6B4C4E]">1 month order · Shipping at checkout</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    toggleWishlist({
                      id: selectedPack.id,
                      kind: "pack",
                      name: selectedPack.name,
                      price: selectedPack.price,
                      image_url: selectedPack.image_url,
                    })
                  }
                  aria-label={
                    isWishlisted(selectedPack.id)
                      ? `Remove ${selectedPack.name} from wishlist`
                      : `Save ${selectedPack.name} to wishlist`
                  }
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#6E0C10]/25 bg-white text-[#6E0C10] hover:bg-[#DFA5A0]/25"
                >
                  <Heart
                    className={`h-5 w-5 ${
                      isWishlisted(selectedPack.id) ? "fill-[#85150F] text-[#85150F]" : ""
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(
                      {
                        id: selectedPack.id,
                        kind: "pack",
                        name: selectedPack.name,
                        price: selectedPack.price,
                        image_url: selectedPack.image_url,
                      },
                      1
                    );
                    setSelectedPack(null);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Add to cart
                </button>
              </div>
            </div>
          </>
        )}
      </FocusTrapModal>
    </section>
  );
}
