# The Crumbs Club — System Architecture, Flows, Routes & Schemas

This document maps every module, data flow, route, external integration, and database/spreadsheet schema powering **The Crumbs Club**.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  User["Visitor / Customer Browser"] -->|"HTTPS"| NextApp["Next.js App Router (Vercel)"]
  Owner["Owner / Maintainer"] -->|"Edits Spreadsheet"| GSheet["Google Sheets (CMS & Ledger)"]

  NextApp -->|"Read Catalogue (60s ISR) + Append Orders/Messages"| GSheet
  GSheet -->|"Mirror Catalogue + Order Statuses"| NeonDB["Neon Serverless Postgres"]
  NextApp -->|"Users, Carts, Wishlists, Orders, Reset Tokens"| NeonDB
  NextApp -->|"Media Library & Payment Proofs"| NeonS3["Neon S3 Storage (Bucket: crumbs)"]
  NextApp -->|"Order & Reset Emails (Resend or Console Stub)"| Resend["Resend Email API"]
  Admin["Owner / Admin (/admin)"] -->|"Edit Copy, Upload/Delete Media, Mark PAID"| NextApp
  User -->|"Dynamic UPI QR / Deep Link"| UPI["Customer UPI App (GPay / PhonePe / Paytm)"]
```

---

## 2. Website Navigation & Scroll Module Map

```mermaid
flowchart TD
  Layout["RootLayout (layout.tsx)"] --> Providers["StoreProvider + LenisProvider"]
  Providers --> Navbar["Navbar.tsx (Sticky Burgundy Header)"]
  Providers --> Main["Main Content"]
  Providers --> Footer["Footer.tsx"]

  Navbar -->|"Panels (1 open at a time)"| Menu["Mobile Full-Screen Menu"]
  Navbar -->|"Panels (1 open at a time)"| Cart["CartDrawer.tsx"]
  Navbar -->|"Panels (1 open at a time)"| Wish["WishlistDrawer.tsx"]
  Navbar -->|"Panels (1 open at a time)"| Acct["AccountModal.tsx"]

  Main --> Home["Landing Page (/)"]
  Main --> Checkout["Checkout Page (/checkout)"]
  Main --> Policies["Policies Page (/policies)"]
  Main --> ShopRedir["Legacy /shop -> Redirects to /#shop"]

  Home --> S1["#home: HeroSection.tsx (Storefront Glow + Parallax)"]
  S1 --> S2["#about: AboutSection.tsx + FrameSequence.tsx (210 WebP Frames)"]
  S2 --> S3["#packs: PacksSection.tsx (Menu Board + Pack Detail Modal)"]
  S3 --> S4["#shop: ShopClient.tsx (Tilted Hotspots + Envelope->Packs + Bill->Receipt)"]
  S4 --> S5["#connect: ConnectSection.tsx (Form -> POST /api/connect)"]
  S5 --> S6["#faq: FaqSection.tsx (Accessible Accordion)"]
```

---

## 3. Google Sheets ↔ Neon Postgres ↔ Website Sync Flow

The owner **only needs to edit Google Sheets**. Every 60 seconds (or immediately via `POST /api/revalidate`), the server validates the Sheet, updates the live website, and mirrors additions, edits, and deletions into Neon Postgres.

```mermaid
sequenceDiagram
  participant Owner as Owner (Google Sheets)
  participant ISR as Next.js getCatalogue()
  participant Neon as Neon Postgres DB
  participant Site as Website UI (/ & /checkout)

  Owner->>Owner: Add/Edit/Delete Items, Images, Packs, Settings
  Site->>ISR: Page request / 60s ISR revalidation
  ISR->>Owner: Read Categories, Items, Packs, PackItems, Settings, Orders
  alt Sheets API succeeds
    ISR->>ISR: Validate rows, strip currency symbols, dedupe IDs
    ISR->>Neon: syncCatalogueToDb() (Upsert active + prune deleted IDs)
    ISR->>Neon: syncOrderRowsToDb() (Sync PAID / CANCELLED status edits)
    ISR-->>Site: Render live catalogue
  else Sheets API unreachable
    ISR-->>Site: Serve last cached copy or seed-catalogue.json
  end
```

---

## 4. Checkout & Manual UPI Payment Lifecycle

```mermaid
stateDiagram-v2
  [*] --> CartReview: Add Packs or Shop Items
  CartReview --> PENDING_PAYMENT: POST /api/orders (Server recomputes prices & shipping)
  PENDING_PAYMENT --> PAYMENT_SUBMITTED: Customer pays via UPI QR/App & submits UTR (+ optional S3 proof)
  PAYMENT_SUBMITTED --> PAID: Owner verifies in UPI app & sets status = PAID in Sheet
  PAYMENT_SUBMITTED --> CANCELLED: Owner marks CANCELLED in Sheet
  PENDING_PAYMENT --> CANCELLED: Unpaid / Expired
```

```mermaid
sequenceDiagram
  participant Cust as Customer (/checkout)
  participant API as /api/orders & /api/upload
  participant Neon as Neon Postgres + S3 (crumbs)
  participant Sheet as Google Sheets (Orders tab)

  Cust->>API: POST /api/orders (address + item IDs + idempotencyKey)
  API->>API: Re-validate prices from getCatalogue() + getShippingFee()
  API->>Neon: INSERT INTO orders (status = PENDING_PAYMENT)
  API->>Sheet: Append row to Orders tab
  API-->>Cust: Return orderId (CC-YYYY-XXXX) + signed resume token
  Cust->>Cust: Generate dynamic UPI QR & upi://pay deep link
  opt Optional Screenshot
    Cust->>API: POST /api/upload (image <= 5MB)
    API->>Neon: PutObject -> crumbs/payment-proofs/...
    API-->>Cust: Return proof URL
  end
  Cust->>API: PATCH /api/orders/[orderId] (UTR + proof URL)
  API->>Neon: Update status = PAYMENT_SUBMITTED (flag duplicate UTRs)
  API->>Sheet: Update row status & payment_reference
  API-->>Cust: Show "We'll confirm once we've verified your payment."
```

---

## 5. Authentication & Guest-to-Account Merge Flow

```mermaid
flowchart TD
  Guest["Guest Visitor"] -->|"Browses, adds to Cart & Wishlist"| LS["localStorage (crumbs_cart_v1, crumbs_wishlist_v1)"]
  Guest -->|"Optional Sign In / Register"| Auth["Auth.js (/api/auth/*)"]
  Auth -->|"Credentials (bcryptjs) or Google OAuth"| NeonUsers["Neon Postgres: users table"]
  Auth -->|"Session becomes authenticated"| Sync["POST /api/user/sync (mode: merge)"]
  LS -->|"Guest items"| Sync
  NeonUsers -->|"Saved account items"| Sync
  Sync -->|"Deduplicate by ID, sum quantities (cap 20)"| Merged["Updated Cart & Wishlist in Neon + localStorage"]
```

---

## 6. Complete Route Map

### Page Routes
| Route | Rendering | Purpose |
|---|---|---|
| `/` | ISR (`60s`) | Main scroll-driven site: Hero, About (210-frame canvas), Packs, Shop, Connect, FAQ |
| `/shop` | Static Redirect | Redirects to `/#shop` so legacy links keep working |
| `/checkout` | ISR (`60s`) | Address form, server-verified summary, dynamic UPI QR/deep link, UTR + S3 proof submission |
| `/admin` | Dynamic (Auth Cookie) | Password-protected CMS: Site Content editor, Media Library (Neon S3 + DB), Order verification, Sheet Sync & Integrations status |
| `/policies` | Static | Shipping & one-month order policies |
| `/sitemap.xml`, `/robots.txt`, `/icon.svg` | Generated | SEO metadata & brand favicon |

### API Routes
| Endpoint | Methods | Rate Limit | Purpose |
|---|---|---|---|
| `/api/connect` | `POST` | 6 / min / IP | Validates Connect form (+ honeypot) and appends to Sheet `Messages` tab |
| `/api/orders` | `POST` | 8 / min / IP | Re-validates prices, computes shipping, creates `PENDING_PAYMENT` in Neon + Sheet `Orders` |
| `/api/orders/[orderId]` | `GET`, `PATCH` | 10 / min / IP | `GET` resumes order via HMAC token; `PATCH` submits UTR (`PAYMENT_SUBMITTED`) & flags duplicates |
| `/api/upload` | `POST` | 10 / min / IP | Uploads optional payment screenshot (`<= 5 MB` PNG/JPG/WebP) to Neon S3 `crumbs` bucket |
| `/api/media/[...key]` | `GET` | Public | Streams uploaded WebP media & payment proofs from Neon S3 `crumbs` bucket |
| `/api/revalidate` | `POST` | Secret header | Immediately invalidates `catalogue` cache (`revalidateTag("catalogue", "max")`) |
| `/api/admin/auth` | `POST`, `DELETE` | Admin cookie | Signs in / out of `/admin` using `ADMIN_PASSCODE` |
| `/api/admin/content` | `GET`, `PUT` | Admin cookie | Reads/saves `EditableSiteContent` JSON in Neon `site_content` + triggers `/` revalidation |
| `/api/admin/upload` | `GET`, `POST`, `DELETE` | Admin cookie | Lists, normalizes (WebP via `sharp`) & uploads to Neon S3 + `media_assets`, or deletes from both |
| `/api/admin/orders` | `GET`, `PATCH` | Admin cookie | Lists orders and updates order status (`PAID` / `CANCELLED`) in Neon + Sheet + sends confirmation email |
| `/api/auth/[...nextauth]` | `GET`, `POST` | Auth.js | Credentials + optional Google OAuth session endpoints |
| `/api/auth/register` | `POST` | 10 / min / IP | Registers new user with `bcryptjs` password hash in Neon `users` |
| `/api/auth/forgot-password` | `POST` | 5 / min / IP | Creates 1-hour reset token in Neon `reset_tokens` & sends email via Resend (`/?reset=<token>`) |
| `/api/auth/reset-password` | `POST` | 10 / min / IP | Validates token from `reset_tokens`, updates `users.password_hash`, and deletes used token |
| `/api/user/sync` | `POST` | Authenticated | Merges or replaces user's `cart` and `wishlist` in Neon `users` |
| `/api/user/orders` | `GET` | Authenticated | Syncs latest `Orders` statuses from Sheet into Neon and returns user's order history |

---

## 7. Database & Spreadsheet Schemas

### Neon Postgres ER Diagram

```mermaid
erDiagram
  users {
    TEXT id PK
    TEXT name
    TEXT email UK
    TEXT password_hash
    TEXT provider
    TIMESTAMPTZ created_at
    JSONB cart
    JSONB wishlist
  }

  orders {
    TEXT order_id PK
    TIMESTAMPTZ timestamp
    TEXT name
    TEXT email
    TEXT phone
    TEXT address
    JSONB items
    INTEGER subtotal
    INTEGER shipping
    INTEGER total
    TEXT status
    TEXT payment_reference
    TEXT notes
    TEXT user_id FK
    TEXT idempotency_key UK
  }

  reset_tokens {
    TEXT email PK
    TEXT token
    BIGINT expires_at
  }

  catalogue_categories {
    TEXT id PK
    TEXT name
    TEXT slug
    TEXT description
    DOUBLE hotspot_x
    DOUBLE hotspot_y
    DOUBLE hotspot_w
    DOUBLE hotspot_h
    DOUBLE rotate_deg
    TEXT cutout_url
    TEXT blank_cutout_url
    INTEGER sort_order
    BOOLEAN active
    BOOLEAN coming_soon
    TIMESTAMPTZ updated_at
  }

  catalogue_items {
    TEXT id PK
    TEXT category_id FK
    TEXT name
    TEXT description
    INTEGER price
    TEXT image_url
    BOOLEAN in_stock
    INTEGER sort_order
    BOOLEAN active
    TIMESTAMPTZ updated_at
  }

  catalogue_packs {
    TEXT id PK
    TEXT name
    TEXT tagline
    INTEGER price
    TEXT image_url
    JSONB items
    INTEGER sort_order
    BOOLEAN active
    TIMESTAMPTZ updated_at
  }

  catalogue_settings {
    TEXT key PK
    TEXT value
    TIMESTAMPTZ updated_at
  }

  site_content {
    TEXT id PK
    JSONB data
    TIMESTAMPTZ updated_at
  }

  media_assets {
    TEXT id PK
    TEXT key
    TEXT url
    TEXT original_name
    INTEGER width
    INTEGER height
    TIMESTAMPTZ created_at
  }

  users ||--o{ orders : "places"
  catalogue_categories ||--o{ catalogue_items : "contains"
```

### Google Sheets 7-Tab Schema (Owner CMS & Ledger)

| Tab | Columns | Validation Rules Applied |
|---|---|---|
| `Categories` | `id`, `name`, `slug`, `description`, `hotspot_x`, `hotspot_y`, `hotspot_w`, `hotspot_h`, `rotate_deg`, `cutout_url`, `blank_cutout_url`, `sort_order`, `active`, `coming_soon` | `active` & `coming_soon` = `TRUE`/`FALSE` |
| `Items` | `id`, `category_id`, `name`, `description`, `price`, `image_url`, `in_stock`, `sort_order`, `active` | `category_id` from `Categories!A2:A100`; `in_stock` & `active` = `TRUE`/`FALSE` |
| `Packs` | `id`, `name`, `tagline`, `price`, `image_url`, `sort_order`, `active` | `active` = `TRUE`/`FALSE` |
| `PackItems` | `pack_id`, `item_label`, `photo_url`, `sort_order` | `pack_id` from `Packs!A2:A50` |
| `Settings` | `key`, `value` | Keys: `shipping_flat`, `upi_id`, `contact_email`, `contact_phone`, `instagram`, `announcement_banner` |
| `Messages` | `timestamp`, `name`, `age`, `email`, `message`, `status` | `status` = `NEW` / `REPLIED` / `ARCHIVED` |
| `Orders` | `timestamp`, `order_id`, `name`, `email`, `phone`, `address`, `items_json`, `subtotal`, `shipping`, `total`, `status`, `payment_reference`, `notes` | `status` = `PENDING_PAYMENT` / `PAYMENT_SUBMITTED` / `PAID` / `CANCELLED` |
