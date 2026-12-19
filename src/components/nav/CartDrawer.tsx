"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { FocusTrapModal } from "@/components/ui/FocusTrapModal";
import { TOKENS } from "@/config/tokens";
import { formatShippingLabel, getShippingFee } from "@/lib/shipping";

export function CartDrawer({ shippingFlat = 0 }: { shippingFlat?: number }) {
  const {
    cart,
    activePanel,
    closePanels,
    updateCartQty,
    removeFromCart,
    subtotal,
  } = useStore();

  const open = activePanel === "cart";
  const shippingFee = getShippingFee(cart, undefined, shippingFlat);
  const total = subtotal + shippingFee;
  const hasUnavailable = cart.some((item) => item.unavailable);

  return (
    <FocusTrapModal
      open={open}
      onClose={closePanels}
      ariaLabel="Shopping cart"
      backdropClassName="bg-black/45 justify-end"
      containerClassName="relative flex h-full w-full flex-col bg-[#FAF1DF] text-[#2D1214] shadow-2xl md:w-[420px]"
    >
      <div className="flex items-center justify-between border-b border-[#6E0C10]/15 bg-[#6E0C10] px-5 py-4 text-[#FAF1DF]">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold">Your Parcel</h2>
        </div>
        <button
          type="button"
          onClick={closePanels}
          aria-label="Close cart"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#FAF1DF] hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {hasUnavailable && (
          <div className="mb-4 rounded-xl border border-[#85150F]/30 bg-[#DFA5A0]/25 p-3 text-sm text-[#6E0C10]">
            Some items in your cart are no longer available and have been excluded from your total.
          </div>
        )}

        {cart.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center">
            <ShoppingBag className="mb-3 h-10 w-10 text-[#6E0C10]/40" aria-hidden="true" />
            <p className="font-serif text-lg text-[#6E0C10]">Your café parcel is empty.</p>
            <p className="mt-1 text-sm text-[#6B4C4E]">
              Pick a monthly pack or browse individual paper goodies.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/#packs"
                onClick={closePanels}
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#6E0C10] px-5 py-2.5 text-sm font-medium text-[#FAF1DF] hover:bg-[#85150F]"
              >
                View Packs
              </Link>
              <Link
                href="/shop"
                onClick={closePanels}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#6E0C10] px-5 py-2.5 text-sm font-medium text-[#6E0C10] hover:bg-[#6E0C10]/5"
              >
                Visit Shop
              </Link>
            </div>
          </div>
        ) : (
          <ul className="space-y-4">
            {cart.map((item) => (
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
                      {item.kind === "pack" && (
                        <p className="text-xs font-medium text-[#85150F]">1 month (no auto-renew)</p>
                      )}
                      {item.unavailable ? (
                        <p className="mt-0.5 text-xs font-medium text-[#85150F]">
                          No longer available
                        </p>
                      ) : (
                        <p className="mt-0.5 text-sm font-semibold text-[#2D1214]">
                          ₹{((item.price ?? 0) * item.quantity).toLocaleString("en-IN")}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#6B4C4E] hover:bg-[#6E0C10]/10 hover:text-[#6E0C10]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {!item.unavailable && (
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#6E0C10]/25 bg-[#FAF1DF] text-[#6E0C10] disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[1.5rem] text-center text-sm font-medium">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        disabled={item.quantity >= TOKENS.layout.maxCartQty}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#6E0C10]/25 bg-[#FAF1DF] text-[#6E0C10] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {cart.length > 0 && (
        <div className="border-t border-[#6E0C10]/15 bg-[#EFE6D8] px-5 py-4">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6B4C4E]">Subtotal</span>
              <span className="font-semibold">₹{subtotal.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B4C4E]">Shipping</span>
              <span className="text-[#6B4C4E]">{formatShippingLabel(shippingFee)}</span>
            </div>
            <div className="flex justify-between border-t border-[#6E0C10]/10 pt-2 text-base font-bold text-[#6E0C10]">
              <span>Total</span>
              <span>₹{total.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <Link
            href="/checkout"
            onClick={closePanels}
            className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] transition hover:bg-[#85150F]"
          >
            Checkout
          </Link>
        </div>
      )}
    </FocusTrapModal>
  );
}
