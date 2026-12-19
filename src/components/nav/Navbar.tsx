"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Heart, Menu, ShoppingCart, User, X } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { useStore } from "@/components/providers/StoreProvider";
import { FocusTrapModal } from "@/components/ui/FocusTrapModal";
import { CartDrawer } from "@/components/nav/CartDrawer";
import { WishlistDrawer } from "@/components/nav/WishlistDrawer";
import { AccountModal } from "@/components/nav/AccountModal";

export function Navbar({
  shippingFlat = 0,
  googleEnabled = false,
  brandName = SITE_CONFIG.brandName,
  logoRoundel = "/brand/logo-roundel.webp",
}: {
  shippingFlat?: number;
  googleEnabled?: boolean;
  brandName?: string;
  logoRoundel?: string;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const {
    activePanel,
    setActivePanel,
    closePanels,
    cartCount,
    wishlistCount,
  } = useStore();

  const [activeAnchor, setActiveAnchor] = useState<string>("home");
  const prevPathnameRef = React.useRef(pathname);

  // Close mobile menu on route change (not initial mount)
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      closePanels();
    }
  }, [pathname, closePanels]);

  // IntersectionObserver for landing page sections
  useEffect(() => {
    if (pathname !== "/") return;
    const ids = ["home", "about", "packs", "shop", "connect", "faq"];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id === "faq" ? "connect" : entry.target.id;
            setActiveAnchor(id);
          }
        }
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0.01 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname]);

  const isLinkActive = (_href: string, anchor: string | null) => {
    if (pathname !== "/") return false;
    return anchor === activeAnchor;
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#D08F33]/25 bg-[#6E0C10] text-[#FAF1DF] shadow-md">
        <div className="mx-auto flex h-20 w-full max-w-[1440px] items-center justify-between gap-1.5 px-2.5 sm:pl-10 sm:pr-4 md:h-24 lg:pl-14 lg:pr-5">
          {/* Left: Hamburger (mobile) + Logo [PLACEHOLDER] */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === "menu" ? "none" : "menu")}
              aria-label="Open navigation menu"
              aria-expanded={activePanel === "menu"}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#FAF1DF] hover:bg-white/10 md:hidden"
            >
              <Menu className="h-6 w-6" />
            </button>

            <Link
              href="/#home"
              aria-label="The Crumbs Club — Home"
              className="flex min-w-0 items-center gap-2 rounded-full py-1 pr-1 focus-visible:outline-[#D08F33] sm:gap-3 sm:pr-2"
            >
              <img
                src={logoRoundel || "/brand/logo-roundel.webp"}
                alt={`${brandName} emblem`}
                className="h-10 w-10 shrink-0 rounded-full border border-[#D08F33]/60 object-cover sm:h-14 sm:w-14 md:h-16 md:w-16"
              />
              <span className="truncate font-serif text-sm font-semibold tracking-tight sm:text-xl lg:text-2xl">
                {brandName}
                <span className="sr-only"> (Placeholder logo)</span>
              </span>
            </Link>
          </div>

          {/* Right: Desktop Nav Links + Cart, Wishlist, Account icons */}
          <div className="flex shrink-0 items-center gap-1 md:gap-4 lg:gap-6">
            <nav aria-label="Main navigation" className="hidden items-center gap-1.5 md:flex">
              {SITE_CONFIG.navLinks.map((link) => {
                const active = isLinkActive(link.href, link.anchor);
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className={`inline-flex min-h-[48px] items-center rounded-full px-4 py-2.5 text-base font-semibold transition-colors lg:px-5 ${
                      active
                        ? "bg-[#FAF1DF] text-[#6E0C10]"
                        : "text-[#FAF1DF]/95 hover:bg-white/10 hover:text-[#FAF1DF]"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={() => setActivePanel(activePanel === "cart" ? "none" : "cart")}
                aria-label={`Open cart (${cartCount} items)`}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-[#FAF1DF] hover:bg-white/10 sm:h-12 sm:w-12"
              >
                <ShoppingCart className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                {cartCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#D08F33] px-1 text-[11px] font-bold text-[#2D1214] sm:right-1 sm:top-1">
                    {cartCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActivePanel(activePanel === "wishlist" ? "none" : "wishlist")}
                aria-label={`Open wishlist (${wishlistCount} saved)`}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-[#FAF1DF] hover:bg-white/10 sm:h-12 sm:w-12"
              >
                <Heart className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                {wishlistCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#DFA5A0] px-1 text-[11px] font-bold text-[#6E0C10] sm:right-1 sm:top-1">
                    {wishlistCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActivePanel(activePanel === "account" ? "none" : "account")}
                aria-label={session?.user ? "Open account menu" : "Sign in or register"}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-[#FAF1DF] hover:bg-white/10 sm:h-12 sm:w-12"
              >
                <User className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              {session?.user && (
                <span
                  className="absolute bottom-2 right-2 h-2.5 w-2.5 rounded-full border border-[#6E0C10] bg-[#D08F33]"
                  aria-hidden="true"
                />
              )}
            </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile full-screen navigation menu */}
      <FocusTrapModal
        open={activePanel === "menu"}
        onClose={closePanels}
        ariaLabel="Mobile navigation menu"
        backdropClassName="bg-[#6E0C10]"
        containerClassName="flex h-full w-full flex-col justify-between p-6 text-[#FAF1DF]"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/logo-roundel.webp"
              alt="The Crumbs Club emblem"
              className="h-10 w-10 rounded-full border border-[#D08F33]/60 object-cover"
            />
            <span className="font-serif text-lg font-semibold">The Crumbs Club</span>
          </div>
          <button
            type="button"
            onClick={closePanels}
            aria-label="Close navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#FAF1DF] hover:bg-white/10"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <nav aria-label="Mobile links" className="flex flex-col gap-3">
          {SITE_CONFIG.navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              onClick={closePanels}
              className="flex min-h-[52px] items-center rounded-2xl px-4 font-serif text-2xl font-semibold text-[#FAF1DF] hover:bg-white/10"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <p className="text-center font-script text-xl text-[#DFA5A0]">
          A little happy mail, served with love.
        </p>
      </FocusTrapModal>

      <CartDrawer shippingFlat={shippingFlat} />
      <WishlistDrawer />
      <AccountModal googleEnabled={googleEnabled} />
    </>
  );
}
