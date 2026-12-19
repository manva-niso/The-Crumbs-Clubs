"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import QRCode from "qrcode";
import { CheckCircle2, Clock, ShieldCheck, Smartphone, Upload } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { useStore } from "@/components/providers/StoreProvider";
import { formatShippingLabel, getShippingFee } from "@/lib/shipping";
import type { OrderRecord } from "@/lib/types";

export function CheckoutClient({
  shippingFlat = 0,
  upiId,
}: {
  shippingFlat?: number;
  upiId?: string;
}) {
  const { data: session } = useSession();
  const { cart, subtotal, clearCart } = useStore();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pin, setPin] = useState("");
  const [notes, setNotes] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [orderToken, setOrderToken] = useState<string>("");
  const [queuedNotice, setQueuedNotice] = useState(false);

  const [paymentRef, setPaymentRef] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [duplicateFlag, setDuplicateFlag] = useState(false);

  // Prefill signed-in user
  useEffect(() => {
    if (session?.user) {
      if (session.user.name && !name) setName(session.user.name);
      if (session.user.email && !email) setEmail(session.user.email);
    }
  }, [session, name, email]);

  // Resume pending order on reload from URL ?order=...&token=... or sessionStorage
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlOrder = params.get("order");
    const urlToken = params.get("token");
    const saved = sessionStorage.getItem("crumbs_pending_order");
    let orderId = urlOrder;
    let token = urlToken;

    if (!orderId && saved) {
      try {
        const parsed = JSON.parse(saved) as { orderId: string; token: string };
        orderId = parsed.orderId;
        token = parsed.token;
      } catch {
        // ignore
      }
    }

    if (orderId && token) {
      fetch(`/api/orders/${encodeURIComponent(orderId)}?token=${encodeURIComponent(token)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { order?: OrderRecord } | null) => {
          if (data?.order) {
            setOrder(data.order);
            setOrderToken(token!);
          }
        })
        .catch(() => {});
    }
  }, []);

  const validCart = useMemo(
    () => cart.filter((c) => !c.unavailable && c.price !== null),
    [cart]
  );

  const shippingFee = getShippingFee(
    validCart,
    { name, email, phone, addressLine1, addressLine2, city, state: stateName, pin },
    shippingFlat
  );
  const total = subtotal + shippingFee;
  const displayUpi = upiId || SITE_CONFIG.placeholders.upiId;
  const cleanUpi = displayUpi.replace(/\s*\[PLACEHOLDER\]/i, "").trim();
  const upiUri = order
    ? `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
        "The Crumbs Club"
      )}&am=${order.total}&cu=INR&tn=${encodeURIComponent(order.orderId)}`
    : "";

  useEffect(() => {
    if (!upiUri || !order || order.status !== "PENDING_PAYMENT") {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      color: { dark: "#6E0C10", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [upiUri, order]);

  const handleProofUpload = async (file: File) => {
    if (!order) return;
    setUploadingProof(true);
    setPayError(null);
    try {
      const fd = new FormData();
      fd.append("orderId", order.orderId);
      fd.append("token", orderToken);
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setPayError(data.error || "Could not upload screenshot.");
      } else {
        setProofUrl(data.url);
      }
    } catch {
      setPayError("Network error while uploading screenshot.");
    } finally {
      setUploadingProof(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || validCart.length === 0) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          honeypot,
          name,
          email,
          phone,
          addressLine1,
          addressLine2,
          city,
          state: stateName,
          pin,
          notes,
          items: validCart.map((c) => ({
            id: c.id,
            kind: c.kind,
            quantity: c.quantity,
          })),
        }),
      });

      const data = (await res.json()) as {
        order?: OrderRecord;
        token?: string;
        queued?: boolean;
        error?: string;
      };

      if (!res.ok || !data.order || !data.token) {
        setError(data.error || "Unable to place order. Please check your details.");
        setSubmitting(false);
        return;
      }

      setOrder(data.order);
      setOrderToken(data.token);
      setQueuedNotice(Boolean(data.queued));
      sessionStorage.setItem(
        "crumbs_pending_order",
        JSON.stringify({ orderId: data.order.orderId, token: data.token })
      );
      window.history.replaceState(
        null,
        "",
        `/checkout?order=${encodeURIComponent(data.order.orderId)}&token=${encodeURIComponent(
          data.token
        )}`
      );
      clearCart();
    } catch {
      setError("Network error while creating your order. Your form details are safe — please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPaymentRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || paying) return;
    setPaying(true);
    setPayError(null);

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: orderToken,
          paymentReference: proofUrl ? `${paymentRef} | proof:${proofUrl}` : paymentRef,
        }),
      });

      const data = (await res.json()) as {
        order?: OrderRecord;
        duplicateFlagged?: boolean;
        error?: string;
      };

      if (!res.ok || !data.order) {
        setPayError(data.error || "Could not submit payment reference.");
      } else {
        setOrder(data.order);
        setDuplicateFlag(Boolean(data.duplicateFlagged));
        sessionStorage.removeItem("crumbs_pending_order");
      }
    } catch {
      setPayError("Network error. Please try submitting your reference ID again.");
    } finally {
      setPaying(false);
    }
  };

  // Thank-you / PAYMENT_SUBMITTED state
  if (order && order.status === "PAYMENT_SUBMITTED") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-[#6E0C10]/20 bg-[#EFE6D8] p-8 text-center shadow-lg">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#6E0C10]" aria-hidden="true" />
          <p className="mt-3 font-script text-2xl text-[#85150F]">Thank you!</p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#6E0C10]">
            Order {order.orderId} Received
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#2D1214]">
            We’ll confirm once we’ve verified your payment.
          </p>

          <div className="mt-6 rounded-2xl border border-[#6E0C10]/15 bg-[#FAF1DF] p-4 text-left text-sm">
            <p>
              <span className="font-semibold text-[#6E0C10]">Status:</span>{" "}
              <span className="rounded-full bg-[#D08F33]/25 px-2.5 py-0.5 text-xs font-semibold">
                {order.status}
              </span>
            </p>
            <p className="mt-1.5">
              <span className="font-semibold text-[#6E0C10]">Amount:</span> ₹
              {order.total.toLocaleString("en-IN")}
            </p>
            <p className="mt-1.5">
              <span className="font-semibold text-[#6E0C10]">Submitted Reference:</span>{" "}
              {order.paymentReference}
            </p>
            {duplicateFlag && (
              <p className="mt-2 text-xs font-medium text-[#85150F]">
                Note: This reference ID matched an earlier submission and has been flagged for manual review.
              </p>
            )}
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
            >
              Back to Café Home
            </Link>
            <Link
              href="/shop"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#6E0C10]"
            >
              Continue Browsing
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Manual UPI payment instructions (PENDING_PAYMENT)
  if (order && order.status === "PENDING_PAYMENT") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-[#6E0C10]/20 bg-[#EFE6D8] p-6 shadow-lg sm:p-8">
          <div className="flex items-center gap-2 text-[#85150F]">
            <Clock className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Awaiting Manual UPI Payment
            </span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold text-[#6E0C10]">
            Complete Payment for {order.orderId}
          </h1>
          {queuedNotice && (
            <p className="mt-2 rounded-xl bg-[#FAF1DF] p-3 text-xs text-[#6E0C10]">
              We got your order — confirmation will also arrive by email.
            </p>
          )}

          <div className="mt-6 grid gap-6 rounded-2xl border border-[#6E0C10]/15 bg-[#FAF1DF] p-5 sm:grid-cols-2 sm:items-center">
            <div className="flex flex-col items-center">
              <img
                src={qrDataUrl || SITE_CONFIG.placeholders.upiQrImage}
                alt={`UPI payment QR code for ${order.orderId}`}
                className="h-48 w-48 rounded-xl border border-[#6E0C10]/15 bg-white p-2"
              />
              <p className="mt-2 text-xs text-[#6B4C4E]">
                Scan with GPay, PhonePe, Paytm or any UPI app
              </p>
              <a
                href={upiUri}
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#6E0C10] px-5 py-2 text-xs font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                Pay ₹{order.total.toLocaleString("en-IN")} via UPI App
              </a>
            </div>

            <div className="space-y-2 text-sm">
              <div>
                <p className="text-xs text-[#6B4C4E]">UPI ID</p>
                <p className="font-mono text-sm font-bold text-[#6E0C10]">{displayUpi}</p>
              </div>
              <div>
                <p className="text-xs text-[#6B4C4E]">Exact Amount to Pay</p>
                <p className="text-2xl font-bold text-[#6E0C10]">
                  ₹{order.total.toLocaleString("en-IN")}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B4C4E]">Include in Payment Note</p>
                <p className="font-mono text-sm font-bold text-[#85150F]">{order.orderId}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmitPaymentRef} className="mt-6 space-y-3">
            <label
              htmlFor="upi-ref"
              className="block text-sm font-semibold text-[#6E0C10]"
            >
              After paying in your UPI app, enter your UPI Transaction / Reference ID:
            </label>
            <input
              id="upi-ref"
              type="text"
              required
              minLength={6}
              maxLength={80}
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              placeholder="e.g. 412345678901"
              className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-4 py-3 text-sm"
            />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[#6E0C10]/25 bg-white px-4 py-1.5 text-xs font-medium text-[#6E0C10] hover:bg-[#FAF1DF]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploadingProof
                  ? "Uploading screenshot…"
                  : proofUrl
                  ? "Screenshot attached ✓"
                  : "Attach payment screenshot (optional)"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleProofUpload(f);
                  }}
                />
              </label>
            </div>
            {payError && <p className="text-xs font-medium text-[#85150F]">{payError}</p>}
            <button
              type="submit"
              disabled={paying}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F] disabled:opacity-60"
            >
              {paying ? "Submitting reference…" : "Submit Payment Reference"}
            </button>
            <p className="text-center text-xs text-[#6B4C4E]">
              Payments are verified manually by The Crumbs Club before dispatch.
            </p>
          </form>
        </div>
      </div>
    );
  }

  // Empty cart state
  if (validCart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-bold text-[#6E0C10]">Your parcel is empty</h1>
        <p className="mt-2 text-sm text-[#6B4C4E]">
          Add a monthly pack or individual paper goodies before checking out.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/#packs"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#FAF1DF]"
          >
            Choose a Pack
          </Link>
          <Link
            href="/shop"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#6E0C10]"
          >
            Visit Shop
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="font-script text-2xl text-[#85150F]">Almost yours</p>
      <h1 className="font-serif text-3xl font-bold text-[#6E0C10]">Checkout</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Address Form */}
        <form
          onSubmit={handlePlaceOrder}
          className="space-y-4 rounded-3xl border border-[#6E0C10]/15 bg-[#EFE6D8] p-6 lg:col-span-7"
        >
          <h2 className="font-serif text-xl font-bold text-[#6E0C10]">Delivery Details</h2>

          {/* Honeypot */}
          <div className="hidden" aria-hidden="true">
            <input
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-[#85150F]/10 p-3 text-sm text-[#85150F]">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-name">
                Full Name *
              </label>
              <input
                id="co-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-email">
                Email *
              </label>
              <input
                id="co-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-phone">
              Phone Number *
            </label>
            <input
              id="co-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-addr1">
              Address Line 1 *
            </label>
            <input
              id="co-addr1"
              required
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-addr2">
              Address Line 2 (optional)
            </label>
            <input
              id="co-addr2"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
              className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-city">
                City *
              </label>
              <input
                id="co-city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-state">
                State *
              </label>
              <input
                id="co-state"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-pin">
                PIN Code (6 digits) *
              </label>
              <input
                id="co-pin"
                required
                pattern="\d{6}"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E0C10]" htmlFor="co-notes">
              Order Note (optional)
            </label>
            <textarea
              id="co-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F] disabled:opacity-60"
          >
            {submitting ? "Creating order…" : "Place Order & View UPI Payment"}
          </button>
        </form>

        {/* Order Summary */}
        <aside className="h-fit rounded-3xl border border-[#6E0C10]/15 bg-[#EFE6D8] p-6 lg:col-span-5">
          <h2 className="font-serif text-xl font-bold text-[#6E0C10]">Order Summary</h2>
          <ul className="mt-4 space-y-3">
            {validCart.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 border-b border-[#6E0C10]/10 pb-3 text-sm"
              >
                <div>
                  <p className="font-medium text-[#2D1214]">
                    {item.name} × {item.quantity}
                  </p>
                  {item.kind === "pack" && (
                    <p className="text-xs text-[#85150F]">1 month (no auto-renew)</p>
                  )}
                </div>
                <span className="font-semibold text-[#6E0C10]">
                  ₹{((item.price ?? 0) * item.quantity).toLocaleString("en-IN")}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6B4C4E]">Subtotal</span>
              <span className="font-semibold">₹{subtotal.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B4C4E]">Shipping</span>
              <span className="text-[#6B4C4E]">{formatShippingLabel(shippingFee)}</span>
            </div>
            <div className="flex justify-between border-t border-[#6E0C10]/15 pt-2 text-lg font-bold text-[#6E0C10]">
              <span>Total</span>
              <span>₹{total.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-xl bg-[#FAF1DF] p-3 text-xs text-[#6B4C4E]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#6E0C10]" aria-hidden="true" />
            <span>
              Prices are verified server-side. Payment is via manual UPI transfer and confirmed after
              manual verification.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
