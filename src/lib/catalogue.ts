import fs from "node:fs";
import path from "node:path";
import { unstable_cache } from "next/cache";
import seedCatalogue from "../../seed-catalogue.json";
import { SITE_CONFIG } from "@/config/site";
import { isSheetsConfigured, readSheetTab } from "@/lib/sheets";
import { syncCatalogueToDb, syncOrderRowsToDb } from "@/lib/db";
import type {
  CatalogueData,
  CatalogueSettings,
  Category,
  PackItem,
  PackWithItems,
  ShopItem,
} from "@/lib/types";

let lastGoodCatalogue: CatalogueData | null = null;

function parseBool(val: unknown, defaultVal = true): boolean {
  if (val === undefined || val === null || val === "") return defaultVal;
  if (typeof val === "boolean") return val;
  const s = String(val).trim().toLowerCase();
  if (["false", "0", "no", "n", "inactive", "hidden"].includes(s)) return false;
  if (["true", "1", "yes", "y", "active"].includes(s)) return true;
  return defaultVal;
}

function parseNum(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  const cleaned = String(val).replace(/[₹,\s]/g, "").trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function safeImageUrl(val: unknown, fallback: string): string {
  const s = typeof val === "string" ? val.trim() : "";
  if (!s) return fallback;
  if (s.startsWith("/") || s.startsWith("https://") || s.startsWith("http://")) {
    return s;
  }
  return fallback;
}

function rowsToObjects(rows: string[][]): Array<Record<string, string>> {
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return rows.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = (row[idx] ?? "").trim();
    });
    return obj;
  });
}

function resolveCutoutUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/")) {
    const full = path.join(process.cwd(), "public", url.slice(1));
    return fs.existsSync(full) ? url : undefined;
  }
  return undefined;
}

function buildSeedCatalogue(): CatalogueData {
  const categories: Category[] = (seedCatalogue.categories as Category[])
    .filter((c) => c.active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c) => ({
      ...c,
      cutout_url: resolveCutoutUrl(c.cutout_url),
      blank_cutout_url: resolveCutoutUrl(c.blank_cutout_url),
    }));

  const items: ShopItem[] = (seedCatalogue.items as ShopItem[])
    .filter((i) => i.active)
    .sort((a, b) => a.sort_order - b.sort_order);

  const packItemsMap = new Map<string, PackItem[]>();
  for (const pi of seedCatalogue.packItems as PackItem[]) {
    const list = packItemsMap.get(pi.pack_id) ?? [];
    list.push(pi);
    packItemsMap.set(pi.pack_id, list);
  }

  const packs: PackWithItems[] = (seedCatalogue.packs as Array<PackWithItems>)
    .filter((p) => p.active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((p) => ({
      ...p,
      items: (packItemsMap.get(p.id) ?? []).sort((a, b) => a.sort_order - b.sort_order),
    }));

  return {
    categories,
    items,
    packs,
    settings: {
      shipping_flat: seedCatalogue.settings.shipping_flat ?? 0,
      upi_id: seedCatalogue.settings.upi_id || SITE_CONFIG.placeholders.upiId,
      contact_email:
        seedCatalogue.settings.contact_email || SITE_CONFIG.placeholders.contactEmail,
      instagram: seedCatalogue.settings.instagram || SITE_CONFIG.placeholders.instagramHandle,
      announcement_banner: seedCatalogue.settings.announcement_banner || "",
    },
    source: "seed",
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchFromSheets(): Promise<CatalogueData> {
  if (!isSheetsConfigured()) {
    return buildSeedCatalogue();
  }

  try {
    const [catRows, itemRows, packRows, packItemRows, settingRows] = await Promise.all([
      readSheetTab("Categories"),
      readSheetTab("Items"),
      readSheetTab("Packs"),
      readSheetTab("PackItems"),
      readSheetTab("Settings"),
    ]);

    if (!catRows || !itemRows || !packRows) {
      throw new Error("Missing required tabs in Google Sheet");
    }

    // Parse Categories (de-duplicate IDs, skip missing id/name, ignore inactive)
    const seenCatIds = new Set<string>();
    const categories: Category[] = [];
    for (const r of rowsToObjects(catRows)) {
      if (!r.id || !r.name || seenCatIds.has(r.id)) continue;
      if (!parseBool(r.active, true)) continue;
      seenCatIds.add(r.id);

      const hx = parseNum(r.hotspot_x);
      const hy = parseNum(r.hotspot_y);
      const hw = parseNum(r.hotspot_w);
      const hh = parseNum(r.hotspot_h);
      const slug = r.slug || r.id.replace(/^cat-/, "");

      categories.push({
        id: r.id,
        name: r.name,
        slug,
        description: r.description || "",
        hotspot_x: hx,
        hotspot_y: hy,
        hotspot_w: hw,
        hotspot_h: hh,
        rotate_deg: parseNum(r.rotate_deg) ?? 0,
        cutout_url: resolveCutoutUrl(
          r.cutout_url ? safeImageUrl(r.cutout_url, "") : `/shop/${slug}.png`
        ),
        blank_cutout_url: resolveCutoutUrl(
          r.blank_cutout_url
            ? safeImageUrl(r.blank_cutout_url, "")
            : `/shop/${slug}-blank.png`
        ),
        sort_order: parseNum(r.sort_order) ?? 999,
        active: true,
        coming_soon: parseBool(r.coming_soon, false),
      });
    }
    categories.sort((a, b) => a.sort_order - b.sort_order);

    // Parse Items
    const seenItemIds = new Set<string>();
    const items: ShopItem[] = [];
    for (const r of rowsToObjects(itemRows)) {
      if (!r.id || !r.name || seenItemIds.has(r.id)) continue;
      if (!parseBool(r.active, true)) continue;
      seenItemIds.add(r.id);

      items.push({
        id: r.id,
        category_id: r.category_id || "",
        name: r.name,
        description: r.description || "",
        price: parseNum(r.price),
        image_url: safeImageUrl(r.image_url, "/placeholders/item-placeholder.svg"),
        in_stock: parseBool(r.in_stock, true),
        sort_order: parseNum(r.sort_order) ?? 999,
        active: true,
      });
    }
    items.sort((a, b) => a.sort_order - b.sort_order);

    // Parse PackItems
    const packItemsMap = new Map<string, PackItem[]>();
    if (packItemRows) {
      for (const r of rowsToObjects(packItemRows)) {
        if (!r.pack_id || !r.item_label) continue;
        const list = packItemsMap.get(r.pack_id) ?? [];
        list.push({
          pack_id: r.pack_id,
          item_label: r.item_label,
          photo_url: safeImageUrl(r.photo_url, "/placeholders/item-placeholder.svg"),
          sort_order: parseNum(r.sort_order) ?? 999,
        });
        packItemsMap.set(r.pack_id, list);
      }
    }

    // Parse Packs
    const seenPackIds = new Set<string>();
    const packs: PackWithItems[] = [];
    for (const r of rowsToObjects(packRows)) {
      if (!r.id || !r.name || seenPackIds.has(r.id)) continue;
      if (!parseBool(r.active, true)) continue;
      const price = parseNum(r.price);
      if (price === null) continue;
      seenPackIds.add(r.id);

      packs.push({
        id: r.id,
        name: r.name,
        tagline: r.tagline || "",
        price,
        image_url: safeImageUrl(r.image_url, "/placeholders/pack-placeholder.svg"),
        sort_order: parseNum(r.sort_order) ?? 999,
        active: true,
        items: (packItemsMap.get(r.id) ?? []).sort((a, b) => a.sort_order - b.sort_order),
      });
    }
    packs.sort((a, b) => a.sort_order - b.sort_order);

    // Parse Settings (supports key/value rows OR header/single-row)
    const settings: CatalogueSettings = {
      shipping_flat: 0,
      upi_id: SITE_CONFIG.placeholders.upiId,
      contact_email: SITE_CONFIG.placeholders.contactEmail,
      contact_phone: "",
      instagram: SITE_CONFIG.placeholders.instagramHandle,
      announcement_banner: "",
    };

    if (settingRows && settingRows.length > 0) {
      const objs = rowsToObjects(settingRows);
      if (objs.length > 0 && "key" in objs[0] && "value" in objs[0]) {
        for (const r of objs) {
          if (r.key === "shipping_flat") settings.shipping_flat = parseNum(r.value) ?? 0;
          if (r.key === "upi_id" && r.value) settings.upi_id = r.value;
          if (r.key === "contact_email" && r.value) settings.contact_email = r.value;
          if (r.key === "contact_phone" && r.value) settings.contact_phone = r.value;
          if (r.key === "instagram" && r.value) settings.instagram = r.value;
          if (r.key === "announcement_banner") settings.announcement_banner = r.value;
        }
      } else if (objs.length > 0) {
        const s = objs[0];
        if (s.shipping_flat) settings.shipping_flat = parseNum(s.shipping_flat) ?? 0;
        if (s.upi_id) settings.upi_id = s.upi_id;
        if (s.contact_email) settings.contact_email = s.contact_email;
        if (s.contact_phone) settings.contact_phone = s.contact_phone;
        if (s.instagram) settings.instagram = s.instagram;
        if (s.announcement_banner) settings.announcement_banner = s.announcement_banner;
      }
    }

    const result: CatalogueData = {
      categories,
      items,
      packs,
      settings,
      source: "sheets",
      fetchedAt: new Date().toISOString(),
    };

    lastGoodCatalogue = result;

    // Mirror Sheet catalogue & order status updates into Neon Postgres in background
    syncCatalogueToDb(result).catch((err) =>
      console.error("[catalogue] Neon catalogue sync failed:", err)
    );
    readSheetTab("Orders")
      .then((orderRows) => {
        if (orderRows) return syncOrderRowsToDb(orderRows);
      })
      .catch((err) => console.error("[catalogue] Neon order sync failed:", err));

    return result;
  } catch (err) {
    console.error("[catalogue] Sheets fetch failed, falling back:", err);
    if (lastGoodCatalogue) {
      return { ...lastGoodCatalogue, source: "cache" };
    }
    return buildSeedCatalogue();
  }
}

export const getCatalogue = unstable_cache(fetchFromSheets, ["crumbs-catalogue-v1"], {
  revalidate: 60,
  tags: ["catalogue"],
});
