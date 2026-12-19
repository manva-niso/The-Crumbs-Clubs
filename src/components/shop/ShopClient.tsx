"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Receipt, ShoppingBag, X } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatShippingLabel, getShippingFee } from "@/lib/shipping";
import { CategoryItemList } from "@/components/shop/CategoryItemList";
import { FocusTrapModal } from "@/components/ui/FocusTrapModal";
import { SafeImg } from "@/components/ui/SafeImg";
import type { EditableSiteContent } from "@/lib/site-content";
import type { Category, PackWithItems, ShopItem } from "@/lib/types";

gsap.registerPlugin(ScrollTrigger);

function CutoutImageOrPlaceholder({
  src,
  alt,
  label,
  variant,
}: {
  src?: string;
  alt: string;
  label: string;
  variant: "filled" | "blank";
}) {
  const [failed, setFailed] = useState(!src);

  if (failed || !src) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center rounded-xl border-2 p-2 text-center ${
          variant === "blank"
            ? "border-[#6E0C10]/35 bg-[#FAF1DF] shadow-inner"
            : "border-dashed border-[#6E0C10]/40 bg-[#FAF1DF]/20 backdrop-blur-[1px]"
        }`}
      >
        {variant === "filled" && (
          <span className="rounded-full bg-[#FAF1DF]/90 px-2.5 py-1 text-[11px] font-semibold text-[#6E0C10] shadow-sm">
            {label}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-full w-full object-contain"
    />
  );
}

export function ShopClient({
  categories,
  items,
  packs = [],
  content,
}: {
  categories: Category[];
  items: ShopItem[];
  packs?: PackWithItems[];
  content?: EditableSiteContent["shop"];
}) {
  const eyebrow = content?.eyebrow ?? "The Paper Counter";
  const heading = content?.heading ?? "Individual Café Goodies";
  const desktopHint =
    content?.desktopHint ??
    "Click any item on the café table to lift it up and browse what’s available.";
  const mobileHint =
    content?.mobileHint ??
    "Tap any category card below to browse individual prints, stickers & paper ephemera.";
  const sceneImage = content?.sceneImage || "/art/shop-scene.webp";
  const { addToCart, cart, subtotal } = useStore();
  const [activeCat, setActiveCat] = useState<Category | null>(null);
  const [packsOpen, setPacksOpen] = useState(false);
  const [billOpen, setBillOpen] = useState(false);
  const [showList, setShowList] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [debugHotspots, setDebugHotspots] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const filledRef = useRef<HTMLDivElement | null>(null);
  const blankRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mqReduced.matches) return;
    const section = sectionRef.current;
    if (!section) return;
    const ctx = gsap.context(() => {
      const reveals = section.querySelectorAll("[data-reveal]");
      gsap.fromTo(
        reveals,
        { opacity: 0, y: 36 },
        {
          opacity: 1,
          y: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: section,
            start: "top 80%",
            once: true,
          },
        }
      );
    }, section);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("debug") === "hotspots") setDebugHotspots(true);

    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const hotspotCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          !c.coming_soon &&
          c.hotspot_x !== null &&
          c.hotspot_y !== null &&
          c.hotspot_w !== null &&
          c.hotspot_h !== null
      ),
    [categories]
  );

  const extraCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          !c.coming_soon &&
          (c.hotspot_x === null ||
            c.hotspot_y === null ||
            c.hotspot_w === null ||
            c.hotspot_h === null)
      ),
    [categories]
  );

  const itemsForActive = useMemo(() => {
    if (!activeCat) return [];
    return items.filter((i) => i.category_id === activeCat.id);
  }, [activeCat, items]);

  // Lock page scroll while desktop popup is open
  useEffect(() => {
    if (!activeCat || isMobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [activeCat, isMobile]);

  const closeDesktopPopup = useCallback(() => {
    setShowList(false);
    if (tlRef.current) {
      tlRef.current.reverse();
    } else {
      setActiveCat(null);
    }
  }, []);

  // Esc closes desktop popup
  useEffect(() => {
    if (!activeCat || isMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDesktopPopup();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeCat, isMobile, closeDesktopPopup]);

  const openCategory = (cat: Category, sourceEl?: HTMLElement | null) => {
    if (cat.coming_soon) return;
    if (cat.slug === "bill") {
      setBillOpen(true);
      return;
    }

    if (isMobile) {
      setActiveCat(cat);
      setShowList(true);
      return;
    }

    // If a reverse animation is mid-way, kill it and restart cleanly
    if (tlRef.current) {
      tlRef.current.kill();
      tlRef.current = null;
    }

    setActiveCat(cat);
    setShowList(false);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sourceRect = sourceEl?.getBoundingClientRect();

    requestAnimationFrame(() => {
      const card = cardRef.current;
      const backdrop = backdropRef.current;
      const filled = filledRef.current;
      const blank = blankRef.current;
      if (!card || !backdrop || !filled || !blank) return;

      const targetW = Math.min(680, window.innerWidth * 0.86);
      const targetH = Math.min(620, window.innerHeight * 0.72);
      const targetLeft = (window.innerWidth - targetW) / 2;
      const targetTop = (window.innerHeight - targetH) / 2;

      if (reducedMotion || !sourceRect) {
        gsap.set(backdrop, { opacity: 1 });
        gsap.set(card, {
          left: targetLeft,
          top: targetTop,
          width: targetW,
          height: targetH,
          opacity: 1,
        });
        gsap.set(filled, { opacity: 0 });
        gsap.set(blank, { opacity: 1 });
        setShowList(true);
        tlRef.current = null;
        return;
      }

      gsap.set(backdrop, { opacity: 0 });
      gsap.set(card, {
        left: sourceRect.left,
        top: sourceRect.top,
        width: sourceRect.width,
        height: sourceRect.height,
        rotation: cat.rotate_deg ?? 0,
        opacity: 1,
      });
      gsap.set(filled, { opacity: 1 });
      gsap.set(blank, { opacity: 0 });

      const tl = gsap.timeline({
        onComplete: () => setShowList(true),
        onReverseComplete: () => {
          setActiveCat(null);
          tlRef.current = null;
        },
      });

      tl.to(backdrop, { opacity: 1, duration: 0.35, ease: "power2.out" }, 0)
        .to(
          card,
          {
            left: targetLeft,
            top: targetTop,
            width: targetW,
            height: targetH,
            rotation: 0,
            duration: 0.5,
            ease: "power3.out",
          },
          0
        )
        .to(filled, { opacity: 0, duration: 0.32, ease: "power1.inOut" }, 0.12)
        .to(blank, { opacity: 1, duration: 0.32, ease: "power1.inOut" }, 0.12);

      tlRef.current = tl;
    });
  };

  return (
    <section
      id="shop"
      ref={sectionRef}
      className="border-t border-[#6E0C10]/10 bg-[#FAF1DF] py-16 sm:py-20"
    >
      {/* Header strip */}
      <div data-reveal className="px-4 pb-8 text-center sm:px-6">
        <p className="font-script text-2xl text-[#85150F]">{eyebrow}</p>
        <h2 className="mt-1 font-serif text-3xl font-bold text-[#6E0C10] sm:text-4xl">
          {heading}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[#6B4C4E]">
          {isMobile ? mobileHint : desktopHint}
        </p>
      </div>

      {/* Desktop interactive flat-lay scene */}
      <div data-reveal className="mx-auto max-w-[1600px] px-2 sm:px-4">
        <div
          ref={stageRef}
          className="relative aspect-[3/2] w-full overflow-hidden rounded-3xl border border-[#6E0C10]/20 bg-[#EFE6D8] shadow-xl"
        >
          <Image
            src={sceneImage}
            alt="The Crumbs Club bakery flat lay featuring stickers, postcards, punchcards, bookmarks, word search, art prints and receipt"
            fill
            priority
            unoptimized={sceneImage.startsWith("/api/media/")}
            sizes="(max-width: 1280px) 100vw, 1152px"
            className="object-cover"
          />

          {/* Desktop clickable hotspots */}
          <div className="hidden md:block">
            {/* Envelope hotspot -> opens Monthly Packs */}
            {packs.length > 0 && (
              <button
                type="button"
                onClick={() => setPacksOpen(true)}
                aria-label="Open Monthly Packs"
                style={{
                  left: "7.85%",
                  top: "4.35%",
                  width: "24.8%",
                  height: "31.93%",
                  transform: "rotate(-14.98deg)",
                }}
                className={`group absolute cursor-pointer rounded-xl transition hover:bg-[#FAF1DF]/12 hover:shadow-[0_0_0_2px_rgba(250,241,223,0.9)] focus-visible:ring-4 focus-visible:ring-[#D08F33] ${
                  debugHotspots ? "border-2 border-dashed border-amber-400 bg-amber-400/15" : ""
                }`}
              >
                <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-[14.98deg] rounded-full bg-[#6E0C10]/90 px-3 py-1 text-xs font-semibold text-[#FAF1DF] opacity-0 shadow transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  Monthly Packs
                </span>
              </button>
            )}

            {hotspotCategories.map((cat) => {
              const x = (cat.hotspot_x ?? 0) * 100;
              const y = (cat.hotspot_y ?? 0) * 100;
              const w = (cat.hotspot_w ?? 0.2) * 100;
              const h = (cat.hotspot_h ?? 0.2) * 100;
              const deg = cat.rotate_deg ?? 0;

              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={cat.coming_soon}
                  onClick={(e) => openCategory(cat, e.currentTarget)}
                  aria-label={
                    cat.coming_soon
                      ? `${cat.name} (Coming soon)`
                      : `Open ${cat.name} category`
                  }
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    width: `${w}%`,
                    height: `${h}%`,
                    transform: `rotate(${deg}deg)`,
                  }}
                  className={`group absolute rounded-xl transition focus-visible:ring-4 focus-visible:ring-[#D08F33] ${
                    cat.coming_soon
                      ? "cursor-not-allowed"
                      : "cursor-pointer hover:bg-[#FAF1DF]/12 hover:shadow-[0_0_0_2px_rgba(250,241,223,0.9)]"
                  } ${debugHotspots ? "border-2 border-dashed border-cyan-400 bg-cyan-400/15" : ""}`}
                >
                  <span
                    style={{ transform: `translate(-50%, -50%) rotate(${-deg}deg)` }}
                    className={`pointer-events-none absolute left-1/2 top-1/2 rounded-full px-3 py-1 text-xs font-semibold shadow transition ${
                      cat.coming_soon
                        ? "bg-[#2D1214]/80 text-[#FAF1DF]"
                        : "bg-[#6E0C10]/90 text-[#FAF1DF] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                    }`}
                  >
                    {cat.coming_soon ? `${cat.name} · Coming soon` : cat.name}
                  </span>

                  {debugHotspots && (
                    <span className="absolute left-1 top-1 rounded bg-cyan-950 px-1.5 py-0.5 text-[10px] text-white">
                      {cat.slug} ({cat.hotspot_x}, {cat.hotspot_y})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Extra categories without hotspot coordinates */}
        {extraCategories.length > 0 && (
          <div className="mt-8">
            <h2 className="font-serif text-xl font-bold text-[#6E0C10]">More goodies</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {extraCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  disabled={cat.coming_soon}
                  onClick={(e) => openCategory(cat, e.currentTarget)}
                  className="flex min-h-[44px] flex-col items-start rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8] p-4 text-left hover:border-[#6E0C10]/40 disabled:opacity-60"
                >
                  <span className="font-serif text-base font-semibold text-[#6E0C10]">
                    {cat.name}
                  </span>
                  <span className="mt-1 text-xs text-[#6B4C4E]">
                    {cat.coming_soon ? "Coming soon" : "Browse items →"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mobile category card grid (<768px) */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:hidden">
          {packs.length > 0 && (
            <button
              type="button"
              onClick={() => setPacksOpen(true)}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#D08F33]/50 bg-[#EFE6D8] text-left shadow-sm transition active:scale-[0.98]"
            >
              <div className="flex h-28 w-full items-center justify-center bg-[#FAF1DF] p-3">
                <img
                  src="/placeholders/pack-placeholder.svg"
                  alt="Monthly Packs"
                  className="h-20 w-20 object-contain"
                />
              </div>
              <div className="p-3">
                <p className="font-serif text-base font-semibold text-[#6E0C10]">
                  Monthly Packs
                </p>
                <p className="mt-0.5 text-xs text-[#85150F]">Open envelope →</p>
              </div>
            </button>
          )}

          {categories
            .filter((c) => !c.coming_soon)
            .map((cat) => (
            <button
              key={cat.id}
              type="button"
              disabled={cat.coming_soon}
              onClick={() => openCategory(cat)}
              className={`flex flex-col overflow-hidden rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8] text-left shadow-sm transition ${
                cat.coming_soon ? "opacity-65" : "active:scale-[0.98]"
              }`}
            >
              <div className="flex h-28 w-full items-center justify-center bg-[#FAF1DF] p-3">
                <img
                  src="/placeholders/item-placeholder.svg"
                  alt={cat.name}
                  className="h-20 w-20 object-contain"
                />
              </div>
              <div className="p-3">
                <p className="font-serif text-base font-semibold text-[#6E0C10]">{cat.name}</p>
                <p className="mt-0.5 text-xs text-[#6B4C4E]">
                  {cat.coming_soon ? "Coming soon" : "Tap to view →"}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Cut-out Pop Overlay */}
      {activeCat && !isMobile && (
        <div
          ref={overlayRef}
          role="dialog"
          aria-modal="true"
          aria-label={activeCat.name}
          className="fixed inset-0 z-50"
        >
          <div
            ref={backdropRef}
            onClick={closeDesktopPopup}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />

          <div
            ref={cardRef}
            onClick={(e) => e.stopPropagation()}
            className="fixed overflow-hidden rounded-3xl shadow-2xl"
          >
            {/* Filled cut-out layer */}
            <div ref={filledRef} className="pointer-events-none absolute inset-0">
              <CutoutImageOrPlaceholder
                src={activeCat.cutout_url}
                alt={activeCat.name}
                label={`${activeCat.slug} (placeholder)`}
                variant="filled"
              />
            </div>

            {/* Blank paper layer */}
            <div ref={blankRef} className="pointer-events-none absolute inset-0">
              <CutoutImageOrPlaceholder
                src={activeCat.blank_cutout_url}
                alt=""
                label={`${activeCat.slug} (placeholder)`}
                variant="blank"
              />
            </div>

            {/* Live HTML item list inside the blank panel */}
            <div
              className={`relative z-10 h-full w-full p-6 transition-opacity duration-200 ${
                showList ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <CategoryItemList
                category={activeCat}
                items={itemsForActive}
                onClose={closeDesktopPopup}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet (<=90vh) */}
      <FocusTrapModal
        open={activeCat !== null && isMobile}
        onClose={() => {
          setShowList(false);
          setActiveCat(null);
        }}
        ariaLabel={activeCat ? activeCat.name : "Category items"}
        backdropClassName="bg-black/55 items-end justify-center"
        containerClassName="flex max-h-[90svh] w-full flex-col rounded-t-3xl bg-[#FAF1DF] p-5 shadow-2xl"
      >
        {activeCat && (
          <>
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#6E0C10]/25" />
            <div className="min-h-0 flex-1 overflow-hidden">
              <CategoryItemList
                category={activeCat}
                items={itemsForActive}
                onClose={() => {
                  setShowList(false);
                  setActiveCat(null);
                }}
              />
            </div>
          </>
        )}
      </FocusTrapModal>

      {/* Envelope -> Monthly Packs Modal */}
      <FocusTrapModal
        open={packsOpen}
        onClose={() => setPacksOpen(false)}
        ariaLabel="Monthly Packs"
        backdropClassName="bg-black/55 items-center justify-center p-4"
        containerClassName="relative max-h-[88svh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#6E0C10]/20 bg-[#FAF1DF] p-6 text-[#2D1214] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#6E0C10]/15 pb-3">
          <div>
            <p className="font-script text-xl text-[#85150F]">From the Kraft Envelope</p>
            <h3 className="font-serif text-2xl font-bold text-[#6E0C10]">Monthly Packs</h3>
          </div>
          <button
            type="button"
            onClick={() => setPacksOpen(false)}
            aria-label="Close Monthly Packs"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#6E0C10] hover:bg-[#6E0C10]/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ul className="mt-4 space-y-3">
          {packs.map((pack) => (
            <li
              key={pack.id}
              className="flex flex-col gap-3 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/80 p-3.5 sm:flex-row sm:items-center"
            >
              <SafeImg
                src={pack.image_url}
                fallback="/placeholders/pack-placeholder.svg"
                alt={pack.name}
                className="h-16 w-20 shrink-0 rounded-xl border border-[#6E0C10]/15 object-cover bg-[#FAF1DF]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-serif text-base font-bold text-[#6E0C10]">{pack.name}</p>
                  <p className="font-bold text-[#6E0C10]">
                    ₹{pack.price.toLocaleString("en-IN")}
                  </p>
                </div>
                <p className="text-xs italic text-[#85150F]">{pack.tagline}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-[#6B4C4E]">
                  {pack.items.map((i) => i.item_label).join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  addToCart(
                    {
                      id: pack.id,
                      kind: "pack",
                      name: pack.name,
                      price: pack.price,
                      image_url: pack.image_url,
                    },
                    1
                  );
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#6E0C10] px-4 py-2 text-xs font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                Add to cart
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 text-center">
          <a
            href="#packs"
            onClick={() => setPacksOpen(false)}
            className="text-xs font-semibold text-[#6E0C10] underline hover:text-[#85150F]"
          >
            View full Café Menu ↑
          </a>
        </div>
      </FocusTrapModal>

      {/* Bill / Receipt -> Checkout Bill Modal */}
      <FocusTrapModal
        open={billOpen}
        onClose={() => setBillOpen(false)}
        ariaLabel="Checkout Bill"
        backdropClassName="bg-black/55 items-center justify-center p-4"
        containerClassName="relative max-h-[88svh] w-full max-w-md overflow-y-auto rounded-2xl border-2 border-dashed border-[#DFA5A0] bg-[#FAF1DF] p-6 text-[#2D1214] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#6E0C10]/15 pb-3">
          <div className="flex items-center gap-2 text-[#6E0C10]">
            <Receipt className="h-5 w-5" aria-hidden="true" />
            <div>
              <p className="font-script text-xl leading-none text-[#85150F]">
                The Crumbs Club
              </p>
              <h3 className="font-serif text-xl font-bold text-[#6E0C10]">
                Café Receipt &amp; Checkout Bill
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBillOpen(false)}
            aria-label="Close checkout bill"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#6E0C10] hover:bg-[#6E0C10]/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.filter((c) => !c.unavailable && c.price !== null).length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-serif text-base text-[#6E0C10]">Your bill is empty right now.</p>
            <p className="mt-1 text-xs text-[#6B4C4E]">
              Add a monthly pack or individual paper goodies to see your receipt here.
            </p>
            <a
              href="#packs"
              onClick={() => setBillOpen(false)}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#6E0C10] px-5 py-2 text-xs font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
            >
              Browse Packs
            </a>
          </div>
        ) : (
          <>
            <ul className="mt-4 space-y-2.5 text-sm">
              {cart
                .filter((c) => !c.unavailable && c.price !== null)
                .map((item) => (
                  <li
                    key={item.id}
                    className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#6E0C10]/20 pb-2"
                  >
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-semibold text-[#6E0C10]">
                      ₹{((item.price ?? 0) * item.quantity).toLocaleString("en-IN")}
                    </span>
                  </li>
                ))}
            </ul>

            <div className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6B4C4E]">Subtotal</span>
                <span className="font-semibold">₹{subtotal.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B4C4E]">Shipping</span>
                <span className="text-[#6B4C4E]">
                  {formatShippingLabel(getShippingFee(cart))}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#6E0C10]/20 pt-2 text-base font-bold text-[#6E0C10]">
                <span>Total</span>
                <span>₹{(subtotal + getShippingFee(cart)).toLocaleString("en-IN")}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              onClick={() => setBillOpen(false)}
              className="mt-5 flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
            >
              Proceed to Checkout
            </Link>
          </>
        )}
      </FocusTrapModal>
    </section>
  );
}
