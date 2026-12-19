"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SITE_CONFIG } from "@/config/site";
import { TOKENS } from "@/config/tokens";
import type { EditableSiteContent } from "@/lib/site-content";
import {
  FrameSequence,
  type FrameManifest,
  type FrameSequenceHandle,
} from "@/components/landing/FrameSequence";

gsap.registerPlugin(ScrollTrigger);

const MASCOT_CROP = { x: 0.14, y: 0.05, w: 0.6, h: 0.88 } as const;
const MASCOT_MOBILE_CROP = { x: 0.13, y: 0.05, w: 0.74, h: 0.88 } as const;
/**
 * Preserve the original 210-frame scroll pacing while stopping at frame 77.
 * Reaches frame 77 at the exact same scroll position (76 / 209) and holds there.
 */
const ORIGINAL_FRAME_COUNT = 210;
const KEPT_FRAME_COUNT = 77;
const HOLD_AT_PROGRESS = (KEPT_FRAME_COUNT - 1) / (ORIGINAL_FRAME_COUNT - 1);

export function AboutSection({
  onBgColorChange,
  content,
}: {
  onBgColorChange?: (bg: string) => void;
  content?: EditableSiteContent["about"];
}) {
  const eyebrow = content?.eyebrow ?? SITE_CONFIG.about.eyebrow;
  const heading = content?.heading ?? SITE_CONFIG.about.heading;
  const paragraphs = content?.paragraphs ?? SITE_CONFIG.about.paragraphs;
  const signature = content?.signature ?? SITE_CONFIG.about.signature;
  const sectionRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<FrameSequenceHandle | null>(null);
  const textColRef = useRef<HTMLDivElement | null>(null);
  const [bgColor, setBgColor] = useState<string>(TOKENS.colors.mascotFrameBgFallback);

  const onBgRef = useRef(onBgColorChange);
  onBgRef.current = onBgColorChange;

  const handleManifest = useCallback((m: FrameManifest) => {
    if (m.bgColor) {
      setBgColor(m.bgColor);
      onBgRef.current?.(m.bgColor);
    }
  }, []);

  useEffect(() => {
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mqReduced.matches) {
      frameRef.current?.draw(1);
      return;
    }

    const section = sectionRef.current;
    const textCol = textColRef.current;
    if (!section || !textCol) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: "top 50%",
        end: "bottom 25%",
        scrub: true,
        onUpdate: (self) => {
          const mapped = Math.min(1, self.progress / HOLD_AT_PROGRESS);
          frameRef.current?.draw(mapped);
        },
      });

      const reveals = textCol.querySelectorAll("[data-reveal]");
      gsap.fromTo(
        reveals,
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: textCol,
            start: "top 82%",
            once: true,
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="about"
      ref={sectionRef}
      style={{ backgroundColor: bgColor }}
      className="relative overflow-hidden py-10 text-[#FAF1DF] transition-colors duration-300 sm:py-12"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 sm:px-6 lg:max-w-[1480px] lg:grid-cols-12 lg:gap-8 lg:pl-4 lg:pr-12">
        {/* Left: Cropped & enlarged mascot frame sequence (pushed left on desktop, centered on mobile) */}
        <div className="h-[70svh] min-h-[400px] w-full lg:col-span-5 lg:-ml-4 lg:h-[680px]">
          <FrameSequence
            ref={frameRef}
            crop={MASCOT_CROP}
            mobileCrop={MASCOT_MOBILE_CROP}
            fit="contain"
            alt="The Crumbs Club mascot emerging from the emblem"
            onManifestLoaded={handleManifest}
          />
        </div>

        {/* Right: Widened About us write-up on desktop */}
        <div ref={textColRef} className="lg:col-span-7">
          <p data-reveal className="font-script text-2xl text-[#DFA5A0] sm:text-3xl">
            {eyebrow}
          </p>
          <h2
            data-reveal
            className="mt-1 font-serif text-3xl font-bold leading-snug text-[#FAF1DF] sm:text-4xl lg:text-5xl"
          >
            {heading}
          </h2>

          <div className="mt-4 space-y-3.5 text-base leading-relaxed text-[#FAF1DF]/90 sm:text-lg lg:text-xl">
            {paragraphs.map((p, idx) => (
              <p data-reveal key={idx}>
                {p}
              </p>
            ))}
          </div>

          <p data-reveal className="mt-5 font-script text-2xl text-[#D08F33] sm:text-3xl">
            {signature}
          </p>
        </div>
      </div>
    </section>
  );
}
