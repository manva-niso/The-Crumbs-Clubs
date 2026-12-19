"use client";

import React from "react";
import { Heart, ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { FocusTrapModal } from "@/components/ui/FocusTrapModal";

export function WishlistDrawer() {
  const { wishlist, activePanel, closePanels, addToCart, removeFromWishlist } = useStore();
  const open = activePanel === "wishlist";

  return (
    <FocusTrapModal
      open={open}
      onClose={closePanels}
      ariaLabel="Wishlist"
      backdropClassName="bg-black/45 justify-end"
      containerClassName="relative flex h-full w-full flex-col bg-[#FAF1DF] text-[#2D1214] shadow-2xl md:w-[420px]"
    >
      <div className="flex items-center justify-between border-b border-[#6E0C10]/15 bg-[#6E0C10] px-5 py-4 text-[#FAF1DF]">
        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 fill-current" aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold">Saved Favourites</h2>
        </div>
        <button
          type="button"
          onClick={closePanels}
          aria-label="Close wishlist"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#FAF1DF] hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {wishlist.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center">
            <Heart className="mb-3 h-10 w-10 text-[#DFA5A0]" aria-hidden="true" />
            <p className="font-serif text-base text-[#6E0C10]">
              Nothing saved yet — tap the little heart on anything you love.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {wishlist.map((item) => (
              <li
                key={item.id}
                className={`flex gap-3 rounded-xl border p-3 ${
                  item.unavailable
                    ? "border-neutral-300 bg-neutral-100/80 opacity-65"
                    : "border-[#6E0C10]/15 bg-[#EFE6D8]/60"
                }`}
              >
                <img
                  src={item.image_url || "/placeholders/item-placeholder.svg"}
                  alt={item.name}
                  className="h-20 w-20 shrink-0 rounded-lg border border-[#6E0C10]/10 object-cover bg-[#FAF1DF]"
                />
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-serif text-sm font-semibold text-[#6E0C10]">
                        {item.name}
                      </p>
                      {item.unavailable ? (
                        <p className="mt-0.5 text-xs font-medium text-[#85150F]">
                          No longer available
                        </p>
                      ) : item.price !== null ? (
                        <p className="mt-0.5 text-sm font-semibold">
                          ₹{item.price.toLocaleString("en-IN")}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-[#6B4C4E]">Price coming soon</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromWishlist(item.id)}
                      aria-label={`Remove ${item.name} from wishlist`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#6B4C4E] hover:bg-[#6E0C10]/10 hover:text-[#6E0C10]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {!item.unavailable && item.price !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(
                          {
                            id: item.id,
                            kind: item.kind,
                            name: item.name,
                            price: item.price,
                            image_url: item.image_url,
                          },
                          1
                        );
                      }}
                      className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#6E0C10] px-4 py-2 text-xs font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      Add to cart
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FocusTrapModal>
  );
}
