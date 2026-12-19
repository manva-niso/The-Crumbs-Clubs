"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { TOKENS } from "@/config/tokens";

export interface FrameManifest {
  frameCount: number;
  width: number;
  height: number;
  bgColor: string;
  idleStart: number;
}

export interface FrameCrop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FrameSequenceHandle {
  draw: (progress: number) => void;
}

interface FrameSequenceProps {
  basePath?: string;
  progress?: number;
  fit?: "contain" | "cover";
  crop?: FrameCrop;
  mobileCrop?: FrameCrop;
  endCrop?: FrameCrop;
  fallbackImage?: string;
  alt?: string;
  className?: string;
  onManifestLoaded?: (manifest: FrameManifest) => void;
}

const DEFAULT_CROP: FrameCrop = { x: 0, y: 0, w: 1, h: 1 };

export const FrameSequence = forwardRef<FrameSequenceHandle, FrameSequenceProps>(
  function FrameSequence(
    {
      basePath = TOKENS.frames.mascotIntroBasePath,
      progress = 0,
      fit = "contain",
      crop = DEFAULT_CROP,
      mobileCrop,
      endCrop,
      fallbackImage = "/mascot/standing.webp",
      alt = "The Crumbs Club mascot",
      className = "",
      onManifestLoaded,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const imagesRef = useRef<Array<HTMLImageElement | null>>([]);
    const [manifest, setManifest] = useState<FrameManifest>(TOKENS.frames.defaultManifest);
    const [reducedMotion, setReducedMotion] = useState(false);
    const [useFallback, setUseFallback] = useState(false);
    const [variant, setVariant] = useState<"desktop" | "mobile">("desktop");

    const targetProgressRef = useRef(progress);
    const currentProgressRef = useRef(progress);
    const readyForScrubRef = useRef(false);
    const rafIdRef = useRef<number | null>(null);

    const onManifestRef = useRef(onManifestLoaded);
    onManifestRef.current = onManifestLoaded;

    const cropRef = useRef(crop);
    cropRef.current = crop;
    const mobileCropRef = useRef(mobileCrop);
    mobileCropRef.current = mobileCrop;
    const variantRef = useRef(variant);
    variantRef.current = variant;
    const endCropRef = useRef(endCrop);
    endCropRef.current = endCrop;
    const fitRef = useRef(fit);
    fitRef.current = fit;
    const manifestRef = useRef(manifest);
    manifestRef.current = manifest;

    useImperativeHandle(ref, () => ({
      draw(nextProgress: number) {
        targetProgressRef.current = Math.max(0, Math.min(1, nextProgress));
      },
    }));

    // Sync prop progress if provided
    useEffect(() => {
      targetProgressRef.current = Math.max(0, Math.min(1, progress));
    }, [progress]);

    // Detect reduced motion & mobile/saveData variant
    useEffect(() => {
      const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(mqMotion.matches);
      const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      mqMotion.addEventListener("change", onMotionChange);

      const checkVariant = () => {
        const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
        const isMobile = window.innerWidth < 768 || Boolean(nav.connection?.saveData);
        setVariant(isMobile ? "mobile" : "desktop");
      };
      checkVariant();
      window.addEventListener("resize", checkVariant);

      return () => {
        mqMotion.removeEventListener("change", onMotionChange);
        window.removeEventListener("resize", checkVariant);
      };
    }, []);

    // Load manifest.json ONCE per basePath
    useEffect(() => {
      let active = true;
      fetch(`${basePath}/manifest.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: FrameManifest | null) => {
          if (active && data && data.frameCount > 0) {
            setManifest(data);
            onManifestRef.current?.(data);
            requestAnimationFrame(() => ScrollTrigger.refresh());
          }
        })
        .catch(() => {
          // Keep default manifest
        });
      return () => {
        active = false;
      };
    }, [basePath]);

    // Draw helper using 9-arg drawImage with crop & two-frame crossfade
    const renderAtProgress = (p: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const m = manifestRef.current;
      const total = m.frameCount;
      const imgs = imagesRef.current;

      const effectiveP = p;
      const exact = Math.max(0, Math.min(total - 1, effectiveP * (total - 1)));
      const i0 = Math.floor(exact);
      const i1 = Math.min(total - 1, i0 + 1);
      const frac = exact - i0;

      let img0 = imgs[i0] ?? null;
      if (!img0) {
        for (let offset = 1; offset < total; offset++) {
          if (i0 - offset >= 0 && imgs[i0 - offset]) {
            img0 = imgs[i0 - offset];
            break;
          }
          if (i0 + offset < total && imgs[i0 + offset]) {
            img0 = imgs[i0 + offset];
            break;
          }
        }
      }
      if (!img0) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const baseCrop =
        variantRef.current === "mobile" && mobileCropRef.current
          ? mobileCropRef.current
          : cropRef.current;
      const c0 = baseCrop;
      const c1 = endCropRef.current;
      const t = readyForScrubRef.current ? Math.max(0, Math.min(1, p)) : 0;
      const c: FrameCrop = c1
        ? {
            x: c0.x + (c1.x - c0.x) * t,
            y: c0.y + (c1.y - c0.y) * t,
            w: c0.w + (c1.w - c0.w) * t,
            h: c0.h + (c1.h - c0.h) * t,
          }
        : c0;
      const iw = img0.naturalWidth || m.width;
      const ih = img0.naturalHeight || m.height;
      const sx = c.x * iw;
      const sy = c.y * ih;
      const sw = c.w * iw;
      const sh = c.h * ih;

      const scale =
        fitRef.current === "cover" ? Math.max(cw / sw, ch / sh) : Math.min(cw / sw, ch / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;

      ctx.clearRect(0, 0, cw, ch);
      ctx.globalAlpha = 1;
      ctx.drawImage(img0, sx, sy, sw, sh, dx, dy, dw, dh);

      const img1 = imgs[i1];
      if (frac > 0.005 && i1 !== i0 && img1) {
        ctx.globalAlpha = frac;
        ctx.drawImage(img1, sx, sy, sw, sh, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
    };

    // Preload frames in parallel batches with img.decode()
    useEffect(() => {
      let cancelled = false;
      const total = manifest.frameCount;
      imagesRef.current = new Array(total).fill(null);
      readyForScrubRef.current = false;

      const frameUrl = (idx: number) => {
        const num = String(idx + 1).padStart(4, "0");
        return `${basePath}/${variant}/frame_${num}.webp`;
      };

      const loadAndDecode = async (idx: number) => {
        if (cancelled) return;
        const img = new Image();
        img.decoding = "async";
        img.src = frameUrl(idx);
        try {
          await img.decode();
        } catch {
          // Fallback to onload check if decode rejects
          await new Promise<void>((res) => {
            if (img.complete) return res();
            img.onload = () => res();
            img.onerror = () => res();
          });
        }
        if (cancelled) return;
        if (img.naturalWidth > 0) {
          imagesRef.current[idx] = img;
          if (idx === 0 || (reducedMotion && idx === total - 1)) {
            renderAtProgress(reducedMotion ? 1 : currentProgressRef.current);
          }
        } else if (idx === 0) {
          setUseFallback(true);
        }
      };

      if (reducedMotion) {
        readyForScrubRef.current = true;
        void loadAndDecode(total - 1);
        return () => {
          cancelled = true;
        };
      }

      (async () => {
        await loadAndDecode(0);
        const batchSize = 16;
        const threshold = Math.min(30, total);
        for (let start = 1; start < total; start += batchSize) {
          if (cancelled) break;
          const batch = Array.from(
            { length: Math.min(batchSize, total - start) },
            (_, k) => loadAndDecode(start + k)
          );
          await Promise.all(batch);
          if (!readyForScrubRef.current && start + batchSize >= threshold) {
            readyForScrubRef.current = true;
            ScrollTrigger.refresh();
          }
        }
        if (!cancelled) {
          readyForScrubRef.current = true;
        }
      })();

      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [basePath, variant, manifest.frameCount, reducedMotion]);

    // rAF lerp loop for silky smooth frame crossfading
    useEffect(() => {
      if (useFallback || reducedMotion) return;

      let active = true;
      const tick = () => {
        if (!active) return;
        const target = targetProgressRef.current;
        const current = currentProgressRef.current;
        const diff = target - current;

        if (Math.abs(diff) > 0.0004) {
          const next = current + diff * 0.14;
          currentProgressRef.current = next;
          renderAtProgress(next);
        }
        rafIdRef.current = requestAnimationFrame(tick);
      };

      rafIdRef.current = requestAnimationFrame(tick);
      return () => {
        active = false;
        if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [useFallback, reducedMotion, manifest.frameCount]);

    if (useFallback) {
      return (
        <img
          src={fallbackImage}
          alt={alt}
          className={`h-full w-full object-contain object-center ${className}`}
        />
      );
    }

    return (
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        className={`block h-full w-full will-change-transform ${className}`}
      />
    );
  }
);
