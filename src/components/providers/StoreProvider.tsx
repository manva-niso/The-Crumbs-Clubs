"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { TOKENS } from "@/config/tokens";
import type { CartEntry, WishlistEntry } from "@/lib/types";

export type ActivePanel = "none" | "menu" | "cart" | "wishlist" | "account";

interface StoreContextValue {
  cart: CartEntry[];
  wishlist: WishlistEntry[];
  activePanel: ActivePanel;
  setActivePanel: (panel: ActivePanel) => void;
  closePanels: () => void;
  addToCart: (entry: Omit<CartEntry, "quantity">, quantity?: number) => void;
  updateCartQty: (id: string, quantity: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  toggleWishlist: (entry: WishlistEntry) => void;
  removeFromWishlist: (id: string) => void;
  isWishlisted: (id: string) => boolean;
  cartCount: number;
  wishlistCount: number;
  subtotal: number;
  announcement: string;
  reconcileWithCatalogue: (validIds: Map<string, { price: number | null; active: boolean; in_stock?: boolean }>) => void;
}

const CART_KEY = "crumbs_cart_v1";
const WISHLIST_KEY = "crumbs_wishlist_v1";

const StoreContext = createContext<StoreContextValue | null>(null);

function StoreInner({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlist, setWishlist] = useState<WishlistEntry[]>([]);
  const [activePanel, setActivePanel] = useState<ActivePanel>("none");
  const [announcement, setAnnouncement] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const mergedForEmailRef = useRef<string | null>(null);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const rawCart = localStorage.getItem(CART_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart) as CartEntry[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const rawWish = localStorage.getItem(WISHLIST_KEY);
      if (rawWish) {
        const parsed = JSON.parse(rawWish) as WishlistEntry[];
        if (Array.isArray(parsed)) setWishlist(parsed);
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore quota errors
    }
  }, [cart, wishlist, hydrated]);

  // Merge guest cart & wishlist into account on sign-in
  useEffect(() => {
    if (!hydrated) return;
    if (status === "authenticated" && session?.user?.email) {
      const email = session.user.email;
      if (mergedForEmailRef.current === email) return;
      mergedForEmailRef.current = email;

      fetch("/api/user/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cart, wishlist, mode: "merge" }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { cart?: CartEntry[]; wishlist?: WishlistEntry[] } | null) => {
          if (data?.cart) setCart(data.cart);
          if (data?.wishlist) setWishlist(data.wishlist);
        })
        .catch(() => {});
    } else if (status === "unauthenticated") {
      mergedForEmailRef.current = null;
    }
  }, [status, session?.user?.email, hydrated, cart, wishlist]);

  const syncToServer = useCallback(
    (nextCart: CartEntry[], nextWishlist: WishlistEntry[]) => {
      if (status !== "authenticated") return;
      fetch("/api/user/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cart: nextCart, wishlist: nextWishlist, mode: "replace" }),
      }).catch(() => {});
    },
    [status]
  );

  const announce = useCallback((msg: string) => {
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(msg));
  }, []);

  const addToCart = useCallback(
    (entry: Omit<CartEntry, "quantity">, quantity = 1) => {
      if (entry.price === null) return;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.id === entry.id);
        let next: CartEntry[];
        if (idx >= 0) {
          next = prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  quantity: Math.min(TOKENS.layout.maxCartQty, item.quantity + quantity),
                }
              : item
          );
        } else {
          next = [
            ...prev,
            {
              ...entry,
              quantity: Math.min(TOKENS.layout.maxCartQty, Math.max(1, quantity)),
            },
          ];
        }
        syncToServer(next, wishlist);
        return next;
      });
      announce(`Added ${entry.name} to cart.`);
    },
    [announce, syncToServer, wishlist]
  );

  const updateCartQty = useCallback(
    (id: string, quantity: number) => {
      setCart((prev) => {
        const clamped = Math.min(TOKENS.layout.maxCartQty, Math.max(1, quantity));
        const next = prev.map((item) =>
          item.id === id ? { ...item, quantity: clamped } : item
        );
        syncToServer(next, wishlist);
        return next;
      });
    },
    [syncToServer, wishlist]
  );

  const removeFromCart = useCallback(
    (id: string) => {
      setCart((prev) => {
        const next = prev.filter((item) => item.id !== id);
        syncToServer(next, wishlist);
        return next;
      });
      announce("Removed item from cart.");
    },
    [announce, syncToServer, wishlist]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    syncToServer([], wishlist);
  }, [syncToServer, wishlist]);

  const toggleWishlist = useCallback(
    (entry: WishlistEntry) => {
      setWishlist((prev) => {
        const exists = prev.some((w) => w.id === entry.id);
        const next = exists ? prev.filter((w) => w.id !== entry.id) : [...prev, entry];
        syncToServer(cart, next);
        announce(
          exists
            ? `Removed ${entry.name} from wishlist.`
            : `Saved ${entry.name} to wishlist.`
        );
        return next;
      });
    },
    [announce, cart, syncToServer]
  );

  const removeFromWishlist = useCallback(
    (id: string) => {
      setWishlist((prev) => {
        const next = prev.filter((w) => w.id !== id);
        syncToServer(cart, next);
        return next;
      });
      announce("Removed item from wishlist.");
    },
    [announce, cart, syncToServer]
  );

  const isWishlisted = useCallback(
    (id: string) => wishlist.some((w) => w.id === id),
    [wishlist]
  );

  const reconcileWithCatalogue = useCallback(
    (
      validIds: Map<string, { price: number | null; active: boolean; in_stock?: boolean }>
    ) => {
      setCart((prev) =>
        prev.map((c) => {
          const found = validIds.get(c.id);
          if (!found || !found.active || found.in_stock === false || found.price === null) {
            return { ...c, unavailable: true };
          }
          return { ...c, price: found.price, unavailable: false };
        })
      );
      setWishlist((prev) =>
        prev.map((w) => {
          const found = validIds.get(w.id);
          if (!found || !found.active || found.in_stock === false) {
            return { ...w, unavailable: true };
          }
          return { ...w, price: found.price, unavailable: false };
        })
      );
    },
    []
  );

  const closePanels = useCallback(() => setActivePanel("none"), []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + (item.unavailable ? 0 : item.quantity), 0),
    [cart]
  );
  const wishlistCount = wishlist.length;
  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          item.unavailable || item.price === null ? sum : sum + item.price * item.quantity,
        0
      ),
    [cart]
  );

  const value: StoreContextValue = {
    cart,
    wishlist,
    activePanel,
    setActivePanel,
    closePanels,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    toggleWishlist,
    removeFromWishlist,
    isWishlisted,
    cartCount,
    wishlistCount,
    subtotal,
    announcement,
    reconcileWithCatalogue,
  };

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </StoreContext.Provider>
  );
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <StoreInner>{children}</StoreInner>
    </SessionProvider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
