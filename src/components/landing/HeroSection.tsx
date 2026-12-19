"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import type { EditableSiteContent } from "@/lib/site-content";

gsap.registerPlugin(ScrollTrigger);

export function HeroSection({
  content,
}: {
  content?: EditableSiteContent["hero"];
}) {
  const headline = content?.headline ?? SITE_CONFIG.hero.headline;
  const writeUp = content?.writeUp ?? SITE_CONFIG.hero.writeUp;
  const primaryLabel = content?.primaryCtaLabel ?? SITE_CONFIG.hero.primaryCta.label;
  const secondaryLabel = content?.secondaryCtaLabel ?? SITE_CONFIG.hero.secondaryCta.label;
  const backdropImage = content?.backdropImage || "/art/hero-cafe-glow.webp";
  const sectionRef = useRef<HTMLElement | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 40) setScrolled(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mqReduced.matches) return;

    const section = sectionRef.current;
    const bg = bgRef.current;
    const content = contentRef.current;
    if (!section || !bg || !content) return;

    const ctx = gsap.context(() => {
      // Gentle on-load entrance
      const items = content.querySelectorAll("[data-hero-enter]");
      gsap.fromTo(
        items,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.85,
          stagger: 0.12,
          ease: "power3.out",
          clearProps: "transform",
        }
      );

      // Slow scroll parallax & subtle scale on backdrop (transform only)
      gsap.fromTo(
        bg,
        { scale: 1, yPercent: 0 },
        {
          scale: 1.06,
          yPercent: 4,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="home"
      ref={sectionRef}
      className="relative flex min-h-[calc(100svh-var(--header-h))] w-full flex-col items-center justify-end overflow-hidden bg-[#FAF1DF] pb-8 pt-[26vh] sm:aspect-[3/2] sm:min-h-0 sm:justify-center sm:pb-10 sm:pt-[13%] md:pt-[14%]"
    >
      {/* Storefront backdrop — full 3:2 image on desktop with zero top/bottom crop */}
      <div
        ref={bgRef}
        className="pointer-events-none absolute inset-0 will-change-transform"
      >
        <Image
          src={backdropImage}
          alt="The Crumbs Club cosy café storefront with warm glowing doorway"
          fill
          priority
          unoptimized={backdropImage.startsWith("/api/media/")}
          sizes="100vw"
          className="object-cover object-top sm:object-center"
        />
        {/* Subtle ambient lantern glow overlays */}
        <div
          aria-hidden="true"
          className="animate-lantern-flicker absolute left-[6%] top-[10%] h-24 w-24 rounded-full bg-[#D08F33]/25 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="animate-lantern-flicker absolute right-[6%] top-[10%] h-24 w-24 rounded-full bg-[#D08F33]/25 blur-2xl"
          style={{ animationDelay: "1.8s" }}
        />
      </div>

      {/* Text directly over the pale glowing doorway — no box or panel */}
      <div
        ref={contentRef}
        className="relative z-10 mx-auto w-full max-w-md px-4 text-center sm:max-w-lg"
      >
        <h1
          data-hero-enter
          className="font-serif text-3xl font-bold leading-tight text-[#6E0C10] [text-shadow:0_0_18px_rgba(250,241,223,0.95)] sm:text-4xl md:text-[2.75rem]"
        >
          {headline}
        </h1>
        <p
          data-hero-enter
          className="mx-auto mt-3 max-w-md text-sm font-medium leading-relaxed text-[#2D1214] [text-shadow:0_0_16px_rgba(250,241,223,0.95)] sm:text-base"
        >
          {writeUp}
        </p>

        <div
          data-hero-enter
          className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <a
            href={SITE_CONFIG.hero.primaryCta.href}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] shadow-md transition-colors hover:bg-[#85150F] sm:w-auto"
          >
            {primaryLabel}
          </a>
          <Link
            href={SITE_CONFIG.hero.secondaryCta.href}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#6E0C10] bg-[#FAF1DF]/90 px-6 py-3 text-sm font-semibold text-[#6E0C10] transition-colors hover:bg-[#EFE6D8] sm:w-auto"
          >
            {secondaryLabel}
          </Link>
        </div>
      </div>

      {/* Scroll cue that fades after first scroll */}
      <a
        href="#about"
        aria-label="Scroll to About us"
        className={`relative z-10 mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#6E0C10]/90 px-4 py-1.5 text-xs font-medium text-[#FAF1DF] shadow transition-opacity duration-500 ${
          scrolled ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <span>Scroll</span>
        <ArrowDown className="h-3.5 w-3.5 animate-bounce" aria-hidden="true" />
      </a>
    </section>
  );
}
