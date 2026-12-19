export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  hotspot_x: number | null;
  hotspot_y: number | null;
  hotspot_w: number | null;
  hotspot_h: number | null;
  rotate_deg?: number;
  cutout_url?: string;
  blank_cutout_url?: string;
  sort_order: number;
  active: boolean;
  coming_soon: boolean;
}

export interface ShopItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number | null;
  image_url: string;
  in_stock: boolean;
  sort_order: number;
  active: boolean;
}

export interface Pack {
  id: string;
  name: string;
  tagline: string;
  price: number;
  image_url: string;
  sort_order: number;
  active: boolean;
}

export interface PackItem {
  pack_id: string;
  item_label: string;
  photo_url: string;
  sort_order: number;
}

export interface PackWithItems extends Pack {
  items: PackItem[];
}

export interface CatalogueSettings {
  shipping_flat: number;
  upi_id: string;
  contact_email: string;
  contact_phone?: string;
  instagram: string;
  announcement_banner: string;
}

export interface CatalogueData {
  categories: Category[];
  items: ShopItem[];
  packs: PackWithItems[];
  settings: CatalogueSettings;
  source: "sheets" | "cache" | "seed";
  fetchedAt: string;
}

export type CartItemKind = "item" | "pack";

export interface CartEntry {
  id: string;
  kind: CartItemKind;
  name: string;
  price: number | null;
  image_url: string;
  quantity: number;
  subtitle?: string;
  unavailable?: boolean;
}

export interface WishlistEntry {
  id: string;
  kind: CartItemKind;
  name: string;
  price: number | null;
  image_url: string;
  unavailable?: boolean;
}

export interface ShippingAddress {
  name: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pin: string;
}

export type OrderStatus = "PENDING_PAYMENT" | "PAYMENT_SUBMITTED" | "PAID" | "CANCELLED";

export interface OrderRecord {
  orderId: string;
  timestamp: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  items: Array<{
    id: string;
    kind: CartItemKind;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  paymentReference?: string;
  notes?: string;
  userId?: string;
  idempotencyKey?: string;
}
