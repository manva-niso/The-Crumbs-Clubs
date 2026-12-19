# How "The Crumbs Club" Was Built — Complete From-Scratch Guide

This guide explains **what was built**, **why each technology was chosen**, and **how every part of the website works** from the ground up.

---

## 1. What We Built

**The Crumbs Club** is a full-stack e-commerce and storytelling website for a monthly "happy mail" paper club. It combines:

1. **A scroll-driven landing experience (`/`)** with 6 connected sections:
   - `#home` — Full-bleed illustrated storefront hero with subtle ambient motion and doorway-centered typography.
   - `#about` — 210-frame scroll-scrubbed mascot animation (`<canvas>`) paired with the café story.
   - `#packs` — Static mascot holding the café menu board, with live HTML pack cards positioned inside the board (`Soft Crumbs`, `Sweet Crumbs`, `Midnight Craving`) and item-breakdown popups.
   - `#shop` — Interactive bakery flat-lay scene with tilted clickable hotspots on desktop (and a card grid + bottom sheet on mobile), including Envelope → Packs and Bill → Cart/Receipt shortcuts.
   - `#connect` — Contact form validated on client & server, rate-limited, and logged straight to Google Sheets.
   - `#faq` — Accessible accordion + global footer.
2. **Cart, Wishlist & Optional User Accounts:**
   - Guests can browse, save items, add to cart, and check out using `localStorage` without ever creating an account.
   - Signing in (email + password or Google OAuth) merges guest cart/wishlist items into Neon Postgres.
3. **Manual UPI Checkout (`/checkout`):**
   - Server-recomputed totals, dynamic UPI QR & deep link, UTR submission, optional payment screenshot upload to Neon S3, and manual owner verification (`PENDING_PAYMENT` → `PAYMENT_SUBMITTED` → `PAID`).
4. **Google Sheets CMS + Neon Postgres + `/admin` Portal:**
   - The client manages products, prices, packs, and settings in **Google Sheets** (which also opens in Excel).
   - The client manages all website copy, FAQs, policies, uploaded photos, and order approvals in **`/admin`**.

---

## 2. Tech Stack & Why Each Piece Was Chosen

| Layer | Technology | Why |
|---|---|---|
| Framework | **Next.js 16 (App Router) + React + TypeScript** | Server-side rendering + 60s ISR caching for Google Sheets + API routes in one repo for Vercel. |
| Styling | **Tailwind CSS v4** | Fast responsive design (`320px` phones up to `1440px+` desktops) using centralized design tokens. |
| Scroll & Animation | **GSAP + ScrollTrigger + Lenis** | Smooth inertia scrolling (`Lenis`) synced with `ScrollTrigger` section reveals and canvas frame scrubbing. |
| Catalogue CMS | **Google Sheets API (`googleapis`)** | Non-technical owner can add/edit/hide/reorder products & prices in a spreadsheet without touching code. |
| Database | **Neon Serverless Postgres (`@neondatabase/serverless`)** | Stores users, wishlists, orders, password-reset tokens, mirrored catalogue, `site_content`, and `media_assets`. |
| Image Storage & Processing | **Neon S3 (`crumbs` bucket) + `sharp`** | Uploaded photos are auto-oriented, resized, and converted to WebP (`q=85`) before saving to S3. |
| Auth | **Auth.js (`next-auth` v5) + `bcryptjs`** | Optional visitor accounts via email/password or Google OAuth. |
| Email | **Resend (`resend`)** | Sends order confirmation and password-reset emails (gracefully logs to console if no API key). |

---

## 3. Project File Map

```text
src/
├── app/
│   ├── page.tsx                  # Landing page (fetches Sheets catalogue + Neon site_content)
│   ├── layout.tsx                # Fonts, StoreProvider, LenisProvider, Navbar, Footer
│   ├── globals.css               # Tailwind v4 + theme CSS variables + header height
│   ├── shop/page.tsx             # Redirects /shop -> /#shop
│   ├── checkout/page.tsx         # Checkout page
│   ├── policies/page.tsx         # Shipping & policies page (reads editable policies)
│   ├── admin/page.tsx            # Owner portal (passes auth state, content, integrations)
│   └── api/
│       ├── connect/route.ts      # Contact form -> validation -> Google Sheets Messages tab
│       ├── orders/route.ts       # Create order (recomputes prices) -> Neon + Sheets
│       ├── orders/[orderId]/route.ts # Resume order + submit UTR -> PAYMENT_SUBMITTED
│       ├── upload/route.ts       # Customer payment proof upload -> Neon S3
│       ├── media/[...key]/route.ts # Streams images stored in Neon S3 `crumbs` bucket
│       ├── revalidate/route.ts   # On-demand ISR cache invalidation
│       ├── auth/                 # NextAuth, register, forgot-password, reset-password
│       ├── user/                 # sync (cart/wishlist merge) & orders (order history)
│       └── admin/                # auth, content, orders, upload (POST & DELETE)
├── components/
│   ├── landing/
│   │   ├── HeroSection.tsx       # Storefront glow hero + doorway text + parallax
│   │   ├── AboutSection.tsx      # 210-frame mascot scrub + story text
│   │   ├── FrameSequence.tsx     # Reusable <canvas> frame player with lerp & crop
│   │   ├── PacksSection.tsx      # Menu board overlay + Pack detail popup
│   │   ├── ConnectSection.tsx    # Contact form UI + honeypot + error/retry states
│   │   ├── FaqSection.tsx        # Accessible single-open accordion
│   │   └── LandingClient.tsx     # Orchestrates all 6 sections on /
│   ├── shop/
│   │   ├── ShopClient.tsx        # Flat-lay tilted hotspots (desktop) & grid+sheet (mobile)
│   │   └── CategoryItemList.tsx  # Shared item list inside desktop popup & mobile sheet
│   ├── nav/
│   │   ├── Navbar.tsx            # Sticky burgundy bar, active section observer, mobile menu
│   │   ├── CartDrawer.tsx        # Slide-over cart drawer
│   │   ├── WishlistDrawer.tsx    # Slide-over wishlist drawer
│   │   └── AccountModal.tsx      # Sign in / Register / Forgot / ?reset=<token> / Orders
│   ├── checkout/CheckoutClient.tsx # Address form, dynamic UPI QR, UTR submission
│   ├── admin/AdminClient.tsx     # Site Content, Media Library, Orders, Sheet Sync UI
│   ├── layout/Footer.tsx         # Brand, explore links, contact & policies
│   ├── providers/                # StoreProvider (cart/wishlist state) & LenisProvider
│   └── ui/                       # FocusTrapModal & SafeImg (automatic fallback on 404)
├── config/
│   ├── tokens.ts                 # Colors, layout limits, menuRect, default frame manifest
│   └── site.ts                   # Default copy, nav links, shop hotspot polygons, FAQs
└── lib/
    ├── catalogue.ts              # Fetches Sheets (60s ISR), syncs to Neon, falls back to seed
    ├── sheets.ts                 # Google Sheets read/write helpers
    ├── db.ts                     # Neon Postgres schema & queries (auto-creates tables)
    ├── s3.ts                     # Neon S3 PutObject / GetObject / DeleteObject helpers
    ├── site-content.ts           # EditableSiteContent defaults + Neon merge helper
    ├── shipping.ts               # Single getShippingFee() stub using Settings.shipping_flat
    ├── auth.ts                   # Auth.js config (Credentials + optional Google)
    ├── admin-auth.ts             # Signed cookie check for /admin
    ├── email.ts                  # Resend email sender + console fallback
    ├── order-token.ts            # HMAC-signed resume tokens for pending orders
    ├── rate-limit.ts             # In-memory per-IP rate limiting for API routes
    └── types.ts                  # Shared TypeScript interfaces
```

---

## 4. How Key Parts Work Under the Hood

### A. Design Tokens & Theme (`src/config/tokens.ts`)
- Brand colors (`#6E0C10` burgundy, `#85150F` brick red, `#FAF1DF` cream, `#EFE6D8` paper beige, `#DFA5A0` dusty rose, `#D08F33` ochre) live in `TOKENS`.
- Sections containing the mascot (`#about` and `#packs`) automatically use `manifest.bgColor` (`#5c1219`, sampled from the frame edge) so there is never a visible rectangle box around the mascot.

### B. Sticky Navbar & Drawers (`Navbar.tsx`, `StoreProvider.tsx`)
- Only **one** panel (`menu`, `cart`, `wishlist`, or `account`) can be open at a time, managed by `StoreProvider`.
- Every drawer/modal uses `FocusTrapModal` (locks body scroll, traps Tab focus, closes on `Esc` or backdrop click, and returns focus on close).
- On narrow mobile screens (`320px–390px`), the left brand `<Link>` uses `min-w-0 flex-1` + `truncate` while the right icon group uses `shrink-0`, preventing overlap at any phone width.
- On login/registration, `StoreProvider` calls `POST /api/user/sync` (`mode: "merge"`), deduplicating cart/wishlist items by ID and summing quantities (capped at `20`).

### C. Smooth 210-Frame Mascot Animation (`FrameSequence.tsx`, `AboutSection.tsx`)
- Raw video frames were converted into 210 WebP frames (`desktop/` at `1280px` and `mobile/` at `720px`) plus `manifest.json` via `scripts/convert-media.mjs` / `scripts/make-frames.sh`.
- Instead of triggering React re-renders on every scroll pixel, `AboutSection` drives a `gsap.to` / `ScrollTrigger` proxy and calls `frameRef.current.setProgress(p)` imperatively.
- `FrameSequence` runs a `requestAnimationFrame` loop that smoothly lerps (`0.12`) toward target progress and cross-fades neighbouring frames (`globalAlpha`) on `<canvas>` using a normalized `crop` rectangle so the mascot is framed cleanly without empty space or watermarks.
- Users with `prefers-reduced-motion: reduce` see a static final frame with no scrubbing.

### D. Packs Menu Board (`PacksSection.tsx`)
- Uses `presenting-menu.webp` with live HTML cards positioned over the blank board using `TOKENS.layout.menuRect` (`x`, `y`, `w`, `h`).
- You can inspect/tune `menuRect` visually by visiting `/?debug=menu`.
- On desktop (`md+`), the `<ul>` inside `menuRect` has `overflow-y-auto`, so adding 4+ packs scrolls cleanly inside the board without overflowing. On phones (`<768px`), packs stack cleanly below the mascot.

### E. Interactive Flat-Lay Shop (`ShopClient.tsx`)
- On **desktop**, each category is a tilted clickable polygon mapped in percentage coordinates over `shop-scene.webp` (tunable via `/?debug=hotspots`).
  - Clicking **Envelope** opens the Monthly Packs modal.
  - Clicking **Bill** opens the Cart/Receipt drawer.
  - Clicking any other category (Stickers, Postcards, Punchcard, Bookmarks, Word search, Art prints) pops open its item list (`CategoryItemList.tsx`) with quantity steppers, Wishlist hearts, and Add-to-cart buttons.
- On **mobile (`<768px`)**, the flat-lay becomes a clean header image followed by a 2-column category card grid that opens items in a mobile bottom sheet.

### F. Google Sheets ↔ Neon Postgres Sync (`catalogue.ts`, `sheets.ts`, `db.ts`)
- `getCatalogue()` uses Next.js `unstable_cache` with a 60-second `revalidate` window (`tag: "catalogue"`).
- When Sheets succeeds, rows are validated/sanitized and mirrored into Neon Postgres (`catalogue_categories`, `catalogue_items`, `catalogue_packs`, `catalogue_settings`) + order statuses (`PAID` / `CANCELLED`) are synced back.
- If Sheets is temporarily unreachable, the site falls back to the last cached copy or `seed-catalogue.json` so the storefront is never blank.
- Any broken or deleted image URL is caught client-side by `SafeImg` (`src/components/ui/SafeImg.tsx`) and replaced with an intentional placeholder SVG.

### G. Checkout & Manual UPI Payment (`CheckoutClient.tsx`, `/api/orders`)
1. Customer fills shipping details and submits.
2. `POST /api/orders` **re-validates every item's price from `getCatalogue()` on the server** (never trusting browser `localStorage` prices), computes shipping via `getShippingFee()` (`src/lib/shipping.ts`), creates `CC-YYYY-XXXX` with status `PENDING_PAYMENT` in Neon + Google Sheets, and returns an HMAC-signed resume token.
3. Page displays a dynamic UPI QR code and `upi://pay` deep link for the exact total.
4. Customer pays in their UPI app and submits their UTR/reference ID (+ optional screenshot uploaded to Neon S3 via `POST /api/upload`), moving status to `PAYMENT_SUBMITTED`.
5. The site **never** auto-confirms payment — the owner verifies in their UPI app and marks the order `PAID` in `/admin` (or Google Sheets), which sends the confirmation email.

### H. Owner Portal (`/admin`, `AdminClient.tsx`)
Protected by `ADMIN_PASSCODE` (signed HTTP-only cookie via `/api/admin/auth`):
- **Site Text & Images:** Edits `EditableSiteContent` stored in Neon `site_content` and immediately revalidates `/`.
- **Media Library:** Drag-and-drop image uploads normalized to WebP by `sharp` (`800×800` for products, max `1600×1200` for banners), uploaded to Neon S3 (`crumbs/media/...`), tracked in Neon `media_assets`, and served via `/api/media/[...key]`. Clicking **Delete** removes both the Neon Postgres row and the Neon S3 object.
- **Orders:** Lists orders, shows UTRs & proof images, and lets the owner click **Mark as PAID** (updates Neon + Sheet + triggers Resend email).
- **Google Sheet Sync & Integrations:** One-click cache refresh and live connection status for Neon DB, Neon S3, Google Sheets, Resend, and Google OAuth.

---

## 5. How to Maintain & Update Day-to-Day

- **Change product prices, items, packs, or `shipping_flat`:** Edit the Google Sheet (changes appear within 60s, or immediately via `/admin` → **Sync Google Sheet**).
- **Change website headings, paragraphs, FAQs, policies, or upload photos:** Open `/admin`.
- **Change colors, fonts, or `menuRect` / hotspot coordinates:** Edit `src/config/tokens.ts` or `src/config/site.ts`, commit, and push to `main` (Vercel auto-deploys).
