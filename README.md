# The Crumbs Club

A cosy monthly "happy mail" club website — built with Next.js (App Router), TypeScript, Tailwind CSS, GSAP + ScrollTrigger, Auth.js, and Google Sheets as a live CMS & order ledger.

---

## 1. Quick Start

```bash
npm install
npm run convert-media   # Converts supplied PNGs & logoToMascot.zip frames to WebP
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Zero-config local mode:** If Google Sheets, Resend, or Neon environment variables are omitted, the site runs cleanly using `seed-catalogue.json`, logs emails to stdout, and stores local dev users/orders/messages in `.data/`.

---

## 2. Environment Variables (`.env.example`)

| Variable | Purpose | Required? |
|---|---|---|
| `GOOGLE_SHEETS_SPREADSHEET_ID` | ID of the Google Sheet acting as CMS & ledger | For live Sheets |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Service account email (share the sheet with it as Editor) | For live Sheets |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Service account private key (`\n` escaped) | For live Sheets |
| `REVALIDATE_SECRET` | Secret for `POST /api/revalidate` on-demand ISR refresh | Optional |
| `ORDER_TOKEN_SECRET` | HMAC secret for signing order resume tokens | Recommended in prod |
| `AUTH_SECRET` | Auth.js session encryption secret (`openssl rand -base64 32`) | Recommended in prod |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google OAuth credentials (optional for visitors) | Optional |
| `NEXTAUTH_URL` | Canonical site URL for Auth.js callbacks (`https://the-crumbs-clubs.vercel.app`) | Recommended in prod |
| `DATABASE_URL` | Neon Serverless Postgres connection string (users, orders, CMS, media metadata) | Recommended in prod |
| `AWS_ENDPOINT_URL_S3` / `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION` / `S3_BUCKET` | Neon S3-compatible object storage (`crumbs` bucket) for media & payment proofs | Optional |
| `RESEND_API_KEY` / `EMAIL_FROM` | Transactional emails (stubbed to console if omitted) | Optional |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL for SEO, sitemap, and reset links | Recommended in prod |
| `ADMIN_PASSCODE` | Passcode for the `/admin` dashboard | Recommended in prod |

---

## 3. Google Sheets CMS & Ledger Tabs

Create a Google Sheet with these tabs (row 1 = headers):

- **`Categories`**: `id`, `name`, `slug`, `description`, `hotspot_x`, `hotspot_y`, `hotspot_w`, `hotspot_h`, `cutout_url`, `blank_cutout_url`, `sort_order`, `active`, `coming_soon`
- **`Items`**: `id`, `category_id`, `name`, `description`, `price`, `image_url`, `in_stock`, `sort_order`, `active`
- **`Packs`**: `id`, `name`, `tagline`, `price`, `image_url`, `sort_order`, `active`
- **`PackItems`**: `pack_id`, `item_label`, `photo_url`, `sort_order`
- **`Settings`**: `key`, `value` (`shipping_flat`, `upi_id`, `contact_email`, `instagram`, `announcement_banner`)
- **`Messages`**: `timestamp`, `name`, `age`, `email`, `message`, `status` (appended by `/api/connect`)
- **`Orders`**: `timestamp`, `order_id`, `name`, `email`, `phone`, `address`, `items_json`, `subtotal`, `shipping`, `total`, `status`, `payment_reference`, `notes` (appended by `/api/orders`)

The catalogue is cached via ISR (`revalidate = 60` seconds) and can also be refreshed immediately via `POST /api/revalidate` with header `x-revalidate-secret`.

---

## 4. Frame & Media Pipeline

### Option A: Using Node (`sharp`) — already included
```bash
npm run convert-media
```
This reads `media/` and `media/Mascot/logoToMascot.zip`, outputs WebP assets to `public/`, generates `desktop/` (1280px) and `mobile/` (720px) frames in `public/frames/mascot-intro/`, and writes `public/frames/mascot-intro/manifest.json` with the sampled edge background colour (`bgColor`).

### Option B: Using `ffmpeg` (`scripts/make-frames.sh`)
```bash
chmod +x scripts/make-frames.sh
./scripts/make-frames.sh ./path/to/raw-frames ./public/frames/mascot-intro
```
Runs:
- Desktop: `ffmpeg -i ezgif-frame-%03d.jpg -vf "scale=1280:-2" -c:v libwebp -q:v 80 desktop/frame_%04d.webp`
- Mobile: `ffmpeg -i ezgif-frame-%03d.jpg -vf "scale=720:-2" -c:v libwebp -q:v 75 mobile/frame_%04d.webp`

---

## 5. Visual Tuning Helpers

- `?debug=menu` on `/` draws the `menuRect` overlay over `presenting-menu.webp` for tuning `TOKENS.layout.menuRect` in `src/config/tokens.ts`.
- `?debug=hotspots` on `/#shop` draws all category hotspot bounding boxes and coordinates.
- `/admin` opens the owner CMS, Media Library, Order verification, and Google Sheet Sync dashboard.

---

## 6. Deploying to Vercel

1. Push the repository to GitHub/GitLab.
2. Import the project in Vercel.
3. Add all environment variables from `.env.example` in Vercel Project Settings.
4. Deploy! Next.js App Router, ISR, and API routes work out of the box.

---

## 7. Further Documentation

- [**How It Was Built (From Scratch Walkthrough)**](Docs/HOW_IT_WAS_BUILT.md) — Complete file map, tech stack rationale, and how every feature works under the hood.
- [**System Architecture, Flows & Schemas**](Docs/ARCHITECTURE_AND_FLOWS.md) — Mermaid diagrams, API routes, and Neon Postgres / Google Sheets schemas.
