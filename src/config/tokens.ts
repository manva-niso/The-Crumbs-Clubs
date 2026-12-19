/**
 * Design tokens & visual configuration [CONFIG]
 * Edit these values here rather than hard-coding in components.
 */

export const TOKENS = {
  colors: {
    burgundy: "#6E0C10",
    brickRed: "#85150F",
    warmCream: "#FAF1DF",
    paperBeige: "#EFE6D8",
    dustyRose: "#DFA5A0",
    goldenOchre: "#D08F33",
    /** Fallback if manifest.bgColor isn't loaded yet; overridden by sampled frame edge colour */
    mascotFrameBgFallback: "#5c1219",
    inkDark: "#2D1214",
    inkMuted: "#6B4C4E",
  },
  layout: {
    maxCartQty: 20,
    wishlistDrawerWidthPx: 420,
    minTapTargetPx: 44,
    /**
     * Normalised rectangle for the menu list inside presenting-menu.webp
     * Tune visually with ?debug=menu
     */
    menuRect: {
      x: 0.512,
      y: 0.295,
      w: 0.428,
      h: 0.555,
      rotateDeg: 0,
    },
  },
  frames: {
    mascotIntroBasePath: "/frames/mascot-intro",
    defaultManifest: {
      frameCount: 210,
      width: 1280,
      height: 720,
      bgColor: "#5c1219",
      idleStart: 24,
    },
  },
} as const;
