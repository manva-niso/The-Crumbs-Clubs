"use client";

import React, { useState } from "react";
import { Heart, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { TOKENS } from "@/config/tokens";
import { useStore } from "@/components/providers/StoreProvider";
import { SafeImg } from "@/components/ui/SafeImg";
import type { Category, ShopItem } from "@/lib/types";

export function CategoryItemList({
  category,
  items,
  onClose,
}: {
  category: Category;
  items: ShopItem[];
  onClose: () => void;
}) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const getQty = (id: string) => quantities[id] ?? 1;
  const setQty = (id: string, q: number) =>
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.min(TOKENS.layout.maxCartQty, Math.max(1, q)),
    }));

  return (
    <div className="flex h-full flex-col text-[#2D1214]">
      <div className="flex items-start justify-between gap-3 border-b border-[#6E0C10]/15 pb-3">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#6E0C10]">{category.name}</h2>
          {category.description && (
            <p className="mt-0.5 text-xs text-[#6B4C4E] sm:text-sm">{category.description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${category.name} panel`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#6E0C10] hover:bg-[#6E0C10]/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-center">
            <p className="font-serif text-base text-[#6B4C4E]">New goodies arriving soon</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const qty = getQty(item.id);
              const wish = isWishlisted(item.id);
              const canBuy = item.in_stock && item.price !== null;
              const isJustAdded = justAddedId === item.id;

              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/75 p-3 sm:flex-row sm:items-center"
                >
                  <SafeImg
                    src={item.image_url}
                    alt={item.name}
                    className="h-20 w-20 shrink-0 rounded-xl border border-[#6E0C10]/10 object-cover bg-[#FAF1DF]"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-base font-semibold text-[#6E0C10]">
                      {item.name}
                    </p>
                    {item.description && (
                      <p className="mt-0.5 text-xs text-[#6B4C4E]">{item.description}</p>
                    )}
                    <p className="mt-1 text-sm font-semibold text-[#2D1214]">
                      {item.price !== null ? (
                        `₹${item.price.toLocaleString("en-IN")}`
                      ) : (
                        <span className="text-xs font-medium text-[#85150F]">
                          Price coming soon
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Quantity stepper */}
                    <div className="flex items-center rounded-full border border-[#6E0C10]/20 bg-[#FAF1DF]">
                      <button
                        type="button"
                        disabled={!canBuy || qty <= 1}
                        onClick={() => setQty(item.id, qty - 1)}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center text-[#6E0C10] disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[1.5rem] text-center text-xs font-semibold">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={!canBuy || qty >= TOKENS.layout.maxCartQty}
                        onClick={() => setQty(item.id, qty + 1)}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center text-[#6E0C10] disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Wishlist toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        toggleWishlist({
                          id: item.id,
                          kind: "item",
                          name: item.name,
                          price: item.price,
                          image_url: item.image_url,
                        })
                      }
                      aria-label={
                        wish
                          ? `Remove ${item.name} from wishlist`
                          : `Save ${item.name} to wishlist`
                      }
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#6E0C10]/20 bg-[#FAF1DF] text-[#6E0C10] hover:bg-[#DFA5A0]/25"
                    >
                      <Heart
                        className={`h-4 w-4 ${wish ? "fill-[#85150F] text-[#85150F]" : ""}`}
                      />
                    </button>

                    {/* Add to cart */}
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => {
                        addToCart(
                          {
                            id: item.id,
                            kind: "item",
                            name: item.name,
                            price: item.price,
                            image_url: item.image_url,
                          },
                          qty
                        );
                        setJustAddedId(item.id);
                        setTimeout(() => setJustAddedId(null), 700);
                      }}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                        canBuy
                          ? "bg-[#6E0C10] text-[#FAF1DF] hover:bg-[#85150F]"
                          : "cursor-not-allowed bg-neutral-300 text-neutral-600"
                      } ${isJustAdded ? "scale-105" : ""}`}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      {isJustAdded ? "Added!" : "Add to cart"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
