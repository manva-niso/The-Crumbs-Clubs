import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type {
  CartEntry,
  CatalogueData,
  OrderRecord,
  OrderStatus,
  WishlistEntry,
} from "@/lib/types";

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  provider: "credentials" | "google";
  createdAt: string;
  cart: CartEntry[];
  wishlist: WishlistEntry[];
}

interface LocalDb {
  users: StoredUser[];
  orders: OrderRecord[];
  resetTokens: Array<{ email: string; token: string; expiresAt: number }>;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "db.json");

function ensureLocalDb(): LocalDb {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const empty: LocalDb = { users: [], orders: [], resetTokens: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(empty, null, 2), "utf8");
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDb>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      resetTokens: Array.isArray(parsed.resetTokens) ? parsed.resetTokens : [],
    };
  } catch {
    return { users: [], orders: [], resetTokens: [] };
  }
}

function saveLocalDb(db: LocalDb): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  return neon(url);
}

let schemaReadyPromise: Promise<void> | null = null;

async function ensureSchema() {
  const sql = getSql();
  if (!sql) return;
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT,
          provider TEXT NOT NULL DEFAULT 'credentials',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          cart JSONB NOT NULL DEFAULT '[]'::jsonb,
          wishlist JSONB NOT NULL DEFAULT '[]'::jsonb
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS orders (
          order_id TEXT PRIMARY KEY,
          timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          address TEXT NOT NULL,
          items JSONB NOT NULL DEFAULT '[]'::jsonb,
          subtotal INTEGER NOT NULL,
          shipping INTEGER NOT NULL,
          total INTEGER NOT NULL,
          status TEXT NOT NULL,
          payment_reference TEXT,
          notes TEXT,
          user_id TEXT,
          idempotency_key TEXT UNIQUE
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS reset_tokens (
          email TEXT PRIMARY KEY,
          token TEXT NOT NULL,
          expires_at BIGINT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS catalogue_categories (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          slug TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          hotspot_x DOUBLE PRECISION,
          hotspot_y DOUBLE PRECISION,
          hotspot_w DOUBLE PRECISION,
          hotspot_h DOUBLE PRECISION,
          rotate_deg DOUBLE PRECISION DEFAULT 0,
          cutout_url TEXT,
          blank_cutout_url TEXT,
          sort_order INTEGER NOT NULL DEFAULT 999,
          active BOOLEAN NOT NULL DEFAULT TRUE,
          coming_soon BOOLEAN NOT NULL DEFAULT FALSE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS catalogue_items (
          id TEXT PRIMARY KEY,
          category_id TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          price INTEGER,
          image_url TEXT NOT NULL,
          in_stock BOOLEAN NOT NULL DEFAULT TRUE,
          sort_order INTEGER NOT NULL DEFAULT 999,
          active BOOLEAN NOT NULL DEFAULT TRUE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS catalogue_packs (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          tagline TEXT NOT NULL DEFAULT '',
          price INTEGER NOT NULL,
          image_url TEXT NOT NULL,
          items JSONB NOT NULL DEFAULT '[]'::jsonb,
          sort_order INTEGER NOT NULL DEFAULT 999,
          active BOOLEAN NOT NULL DEFAULT TRUE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS catalogue_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL DEFAULT '',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS site_content (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS media_assets (
          id TEXT PRIMARY KEY,
          key TEXT NOT NULL,
          url TEXT NOT NULL,
          original_name TEXT NOT NULL,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
}

function mapUserRow(row: Record<string, unknown>): StoredUser {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: row.password_hash ? String(row.password_hash) : undefined,
    provider: (row.provider === "google" ? "google" : "credentials") as "credentials" | "google",
    createdAt: new Date(String(row.created_at)).toISOString(),
    cart: Array.isArray(row.cart) ? (row.cart as CartEntry[]) : [],
    wishlist: Array.isArray(row.wishlist) ? (row.wishlist as WishlistEntry[]) : [],
  };
}

function mapOrderRow(row: Record<string, unknown>): OrderRecord {
  return {
    orderId: String(row.order_id),
    timestamp: new Date(String(row.timestamp)).toISOString(),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone),
    address: String(row.address),
    items: Array.isArray(row.items) ? (row.items as OrderRecord["items"]) : [],
    subtotal: Number(row.subtotal),
    shipping: Number(row.shipping),
    total: Number(row.total),
    status: String(row.status) as OrderRecord["status"],
    paymentReference: row.payment_reference ? String(row.payment_reference) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    userId: row.user_id ? String(row.user_id) : undefined,
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : undefined,
  };
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const norm = email.trim().toLowerCase();
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT * FROM users WHERE LOWER(email) = ${norm} LIMIT 1
    `) as Array<Record<string, unknown>>;
    return rows[0] ? mapUserRow(rows[0]) : null;
  }
  const db = ensureLocalDb();
  return db.users.find((u) => u.email.toLowerCase() === norm) ?? null;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash?: string;
  provider: "credentials" | "google";
}): Promise<StoredUser> {
  const norm = input.email.trim().toLowerCase();
  const user: StoredUser = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    email: norm,
    passwordHash: input.passwordHash,
    provider: input.provider,
    createdAt: new Date().toISOString(),
    cart: [],
    wishlist: [],
  };

  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      INSERT INTO users (id, name, email, password_hash, provider, created_at, cart, wishlist)
      VALUES (
        ${user.id},
        ${user.name},
        ${user.email},
        ${user.passwordHash ?? null},
        ${user.provider},
        ${user.createdAt},
        ${JSON.stringify(user.cart)}::jsonb,
        ${JSON.stringify(user.wishlist)}::jsonb
      )
      RETURNING *
    `) as Array<Record<string, unknown>>;
    if (rows[0]) return mapUserRow(rows[0]);
  }

  const db = ensureLocalDb();
  db.users.push(user);
  saveLocalDb(db);
  return user;
}

export async function updateUserCartAndWishlist(
  email: string,
  cart: CartEntry[],
  wishlist: WishlistEntry[]
): Promise<{ cart: CartEntry[]; wishlist: WishlistEntry[] }> {
  const norm = email.trim().toLowerCase();
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    await sql`
      UPDATE users
      SET cart = ${JSON.stringify(cart)}::jsonb,
          wishlist = ${JSON.stringify(wishlist)}::jsonb
      WHERE LOWER(email) = ${norm}
    `;
    return { cart, wishlist };
  }

  const db = ensureLocalDb();
  const user = db.users.find((u) => u.email.toLowerCase() === norm);
  if (user) {
    user.cart = cart;
    user.wishlist = wishlist;
    saveLocalDb(db);
  }
  return { cart, wishlist };
}

export async function saveOrderRecord(order: OrderRecord): Promise<void> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    await sql`
      INSERT INTO orders (
        order_id, timestamp, name, email, phone, address, items,
        subtotal, shipping, total, status, payment_reference, notes,
        user_id, idempotency_key
      ) VALUES (
        ${order.orderId},
        ${order.timestamp},
        ${order.name},
        ${order.email},
        ${order.phone},
        ${order.address},
        ${JSON.stringify(order.items)}::jsonb,
        ${order.subtotal},
        ${order.shipping},
        ${order.total},
        ${order.status},
        ${order.paymentReference ?? null},
        ${order.notes ?? null},
        ${order.userId ?? null},
        ${order.idempotencyKey ?? null}
      )
      ON CONFLICT (order_id) DO UPDATE SET
        status = EXCLUDED.status,
        payment_reference = EXCLUDED.payment_reference,
        notes = EXCLUDED.notes
    `;
    return;
  }

  const db = ensureLocalDb();
  const idx = db.orders.findIndex((o) => o.orderId === order.orderId);
  if (idx >= 0) {
    db.orders[idx] = order;
  } else {
    db.orders.push(order);
  }
  saveLocalDb(db);
}

export async function getOrderById(orderId: string): Promise<OrderRecord | null> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT * FROM orders WHERE order_id = ${orderId} LIMIT 1
    `) as Array<Record<string, unknown>>;
    return rows[0] ? mapOrderRow(rows[0]) : null;
  }
  const db = ensureLocalDb();
  return db.orders.find((o) => o.orderId === orderId) ?? null;
}

export async function getOrderByIdempotencyKey(key: string): Promise<OrderRecord | null> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT * FROM orders WHERE idempotency_key = ${key} LIMIT 1
    `) as Array<Record<string, unknown>>;
    return rows[0] ? mapOrderRow(rows[0]) : null;
  }
  const db = ensureLocalDb();
  return db.orders.find((o) => o.idempotencyKey === key) ?? null;
}

export async function findDuplicatePaymentReference(
  paymentRef: string,
  excludeOrderId: string
): Promise<boolean> {
  const norm = paymentRef.trim().toLowerCase();
  if (!norm) return false;
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT 1 FROM orders
      WHERE order_id <> ${excludeOrderId}
        AND LOWER(COALESCE(payment_reference, '')) = ${norm}
      LIMIT 1
    `) as Array<Record<string, unknown>>;
    return rows.length > 0;
  }
  const db = ensureLocalDb();
  return db.orders.some(
    (o) =>
      o.orderId !== excludeOrderId &&
      o.paymentReference &&
      o.paymentReference.trim().toLowerCase() === norm
  );
}

export async function getOrdersForEmail(email: string): Promise<OrderRecord[]> {
  const norm = email.trim().toLowerCase();
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT * FROM orders WHERE LOWER(email) = ${norm} ORDER BY timestamp DESC
    `) as Array<Record<string, unknown>>;
    return rows.map(mapOrderRow);
  }
  const db = ensureLocalDb();
  return db.orders
    .filter((o) => o.email.toLowerCase() === norm)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function getNextOrderNumber(): Promise<number> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`SELECT COUNT(*)::int AS cnt FROM orders`) as Array<{ cnt: number }>;
    return (rows[0]?.cnt ?? 0) + 1;
  }
  const db = ensureLocalDb();
  return db.orders.length + 1;
}

export async function createResetToken(email: string): Promise<string> {
  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = Date.now() + 60 * 60 * 1000;
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    await sql`
      INSERT INTO reset_tokens (email, token, expires_at)
      VALUES (${email.toLowerCase()}, ${token}, ${expiresAt})
      ON CONFLICT (email) DO UPDATE SET
        token = EXCLUDED.token,
        expires_at = EXCLUDED.expires_at
    `;
    return token;
  }
  const db = ensureLocalDb();
  db.resetTokens = db.resetTokens.filter((t) => t.email !== email);
  db.resetTokens.push({ email, token, expiresAt });
  saveLocalDb(db);
  return token;
}

export async function resetPasswordWithToken(
  token: string,
  newPasswordHash: string
): Promise<boolean> {
  const now = Date.now();
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT email, expires_at FROM reset_tokens WHERE token = ${token} LIMIT 1
    `) as Array<{ email: string; expires_at: string | number }>;
    const row = rows[0];
    if (!row || Number(row.expires_at) < now) return false;

    await sql`
      UPDATE users SET password_hash = ${newPasswordHash} WHERE LOWER(email) = ${row.email.toLowerCase()}
    `;
    await sql`DELETE FROM reset_tokens WHERE token = ${token}`;
    return true;
  }

  const db = ensureLocalDb();
  const entry = db.resetTokens.find((t) => t.token === token && t.expiresAt >= now);
  if (!entry) return false;
  const user = db.users.find((u) => u.email.toLowerCase() === entry.email.toLowerCase());
  if (!user) return false;
  user.passwordHash = newPasswordHash;
  db.resetTokens = db.resetTokens.filter((t) => t.token !== token);
  saveLocalDb(db);
  return true;
}

/**
 * Mirrors the live Google Sheet catalogue (Categories, Items + images, Packs, Settings)
 * into Neon Postgres, pruning any rows deleted or deactivated in the Sheet.
 */
export async function syncCatalogueToDb(data: CatalogueData): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  await ensureSchema();

  const catIds = data.categories.map((c) => c.id);
  for (const c of data.categories) {
    await sql`
      INSERT INTO catalogue_categories (
        id, name, slug, description, hotspot_x, hotspot_y, hotspot_w, hotspot_h,
        rotate_deg, cutout_url, blank_cutout_url, sort_order, active, coming_soon, updated_at
      ) VALUES (
        ${c.id}, ${c.name}, ${c.slug}, ${c.description},
        ${c.hotspot_x}, ${c.hotspot_y}, ${c.hotspot_w}, ${c.hotspot_h},
        ${c.rotate_deg ?? 0}, ${c.cutout_url ?? null}, ${c.blank_cutout_url ?? null},
        ${c.sort_order}, ${c.active}, ${c.coming_soon}, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        slug = EXCLUDED.slug,
        description = EXCLUDED.description,
        hotspot_x = EXCLUDED.hotspot_x,
        hotspot_y = EXCLUDED.hotspot_y,
        hotspot_w = EXCLUDED.hotspot_w,
        hotspot_h = EXCLUDED.hotspot_h,
        rotate_deg = EXCLUDED.rotate_deg,
        cutout_url = EXCLUDED.cutout_url,
        blank_cutout_url = EXCLUDED.blank_cutout_url,
        sort_order = EXCLUDED.sort_order,
        active = EXCLUDED.active,
        coming_soon = EXCLUDED.coming_soon,
        updated_at = NOW()
    `;
  }
  if (catIds.length > 0) {
    await sql`DELETE FROM catalogue_categories WHERE NOT (id = ANY(${catIds}))`;
  }

  const itemIds = data.items.map((i) => i.id);
  for (const i of data.items) {
    await sql`
      INSERT INTO catalogue_items (
        id, category_id, name, description, price, image_url, in_stock, sort_order, active, updated_at
      ) VALUES (
        ${i.id}, ${i.category_id}, ${i.name}, ${i.description}, ${i.price},
        ${i.image_url}, ${i.in_stock}, ${i.sort_order}, ${i.active}, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        category_id = EXCLUDED.category_id,
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        price = EXCLUDED.price,
        image_url = EXCLUDED.image_url,
        in_stock = EXCLUDED.in_stock,
        sort_order = EXCLUDED.sort_order,
        active = EXCLUDED.active,
        updated_at = NOW()
    `;
  }
  if (itemIds.length > 0) {
    await sql`DELETE FROM catalogue_items WHERE NOT (id = ANY(${itemIds}))`;
  }

  const packIds = data.packs.map((p) => p.id);
  for (const p of data.packs) {
    await sql`
      INSERT INTO catalogue_packs (
        id, name, tagline, price, image_url, items, sort_order, active, updated_at
      ) VALUES (
        ${p.id}, ${p.name}, ${p.tagline}, ${p.price}, ${p.image_url},
        ${JSON.stringify(p.items)}::jsonb, ${p.sort_order}, ${p.active}, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        tagline = EXCLUDED.tagline,
        price = EXCLUDED.price,
        image_url = EXCLUDED.image_url,
        items = EXCLUDED.items,
        sort_order = EXCLUDED.sort_order,
        active = EXCLUDED.active,
        updated_at = NOW()
    `;
  }
  if (packIds.length > 0) {
    await sql`DELETE FROM catalogue_packs WHERE NOT (id = ANY(${packIds}))`;
  }

  const settingEntries = Object.entries(data.settings);
  for (const [k, v] of settingEntries) {
    await sql`
      INSERT INTO catalogue_settings (key, value, updated_at)
      VALUES (${k}, ${String(v ?? "")}, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `;
  }
}

/**
 * Syncs order status & payment_reference edits made in the Google Sheet `Orders` tab
 * back into Neon Postgres `orders` table (and inserts any manually added orders).
 */
export async function syncOrderRowsToDb(rows: string[][]): Promise<void> {
  const sql = getSql();
  if (!sql || rows.length < 2) return;
  await ensureSchema();

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = (name: string) => headers.indexOf(name);

  const idIdx = col("order_id");
  const statusIdx = col("status");
  const refIdx = col("payment_reference");
  const notesIdx = col("notes");
  if (idIdx === -1) return;

  for (const r of rows.slice(1)) {
    const orderId = (r[idIdx] ?? "").trim();
    if (!orderId) continue;
    const status = ((r[statusIdx] ?? "PENDING_PAYMENT").trim() || "PENDING_PAYMENT") as OrderStatus;
    const paymentRef = refIdx >= 0 ? (r[refIdx] ?? "").trim() || null : null;
    const notes = notesIdx >= 0 ? (r[notesIdx] ?? "").trim() || null : null;

    await sql`
      UPDATE orders
      SET status = ${status},
          payment_reference = COALESCE(${paymentRef}, payment_reference),
          notes = COALESCE(${notes}, notes)
      WHERE order_id = ${orderId}
    `;
  }
}

export async function getSiteContentOverrides(): Promise<Record<string, unknown> | null> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT value FROM site_content WHERE key = 'main' LIMIT 1
    `) as Array<{ value: Record<string, unknown> }>;
    return rows[0]?.value ?? null;
  }
  const file = path.join(DATA_DIR, "site-content.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function saveSiteContentOverrides(
  content: Record<string, unknown>
): Promise<void> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    await sql`
      INSERT INTO site_content (key, value, updated_at)
      VALUES ('main', ${JSON.stringify(content)}::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `;
    return;
  }
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(DATA_DIR, "site-content.json"),
    JSON.stringify(content, null, 2),
    "utf8"
  );
}

export interface MediaAssetRecord {
  id: string;
  key: string;
  url: string;
  originalName: string;
  width: number;
  height: number;
  createdAt: string;
}

export async function saveMediaAsset(asset: MediaAssetRecord): Promise<void> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    await sql`
      INSERT INTO media_assets (id, key, url, original_name, width, height, created_at)
      VALUES (${asset.id}, ${asset.key}, ${asset.url}, ${asset.originalName}, ${asset.width}, ${asset.height}, ${asset.createdAt})
    `;
    return;
  }
  const file = path.join(DATA_DIR, "media.json");
  const list = fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, "utf8")) as MediaAssetRecord[])
    : [];
  list.unshift(asset);
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list, null, 2), "utf8");
}

export async function listMediaAssets(): Promise<MediaAssetRecord[]> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT * FROM media_assets ORDER BY created_at DESC LIMIT 100
    `) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      key: String(r.key),
      url: String(r.url),
      originalName: String(r.original_name),
      width: Number(r.width),
      height: Number(r.height),
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));
  }
  const file = path.join(DATA_DIR, "media.json");
  if (!fs.existsSync(file)) return [];
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as MediaAssetRecord[];
  } catch {
    return [];
  }
}

export async function deleteMediaAsset(id: string): Promise<string | null> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      DELETE FROM media_assets WHERE id = ${id} RETURNING key
    `) as Array<{ key: string }>;
    return rows[0]?.key ?? null;
  }
  const file = path.join(DATA_DIR, "media.json");
  if (!fs.existsSync(file)) return null;
  try {
    const list = JSON.parse(fs.readFileSync(file, "utf8")) as MediaAssetRecord[];
    const target = list.find((a) => a.id === id);
    const next = list.filter((a) => a.id !== id);
    fs.writeFileSync(file, JSON.stringify(next, null, 2), "utf8");
    return target?.key ?? null;
  } catch {
    return null;
  }
}

export async function listAllOrders(): Promise<OrderRecord[]> {
  const sql = getSql();
  if (sql) {
    await ensureSchema();
    const rows = (await sql`
      SELECT * FROM orders ORDER BY timestamp DESC LIMIT 100
    `) as Array<Record<string, unknown>>;
    return rows.map(mapOrderRow);
  }
  const db = ensureLocalDb();
  return [...db.orders].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}
