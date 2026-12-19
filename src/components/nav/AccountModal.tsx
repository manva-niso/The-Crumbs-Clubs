"use client";

import React, { useEffect, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { Heart, LogOut, Package, User, X } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { FocusTrapModal } from "@/components/ui/FocusTrapModal";
import type { OrderRecord } from "@/lib/types";

export function AccountModal({ googleEnabled }: { googleEnabled?: boolean }) {
  const { data: session } = useSession();
  const { activePanel, closePanels, setActivePanel } = useStore();
  const open = activePanel === "account";

  const [tab, setTab] = useState<"signin" | "register" | "forgot" | "reset">("signin");
  const [resetToken, setResetToken] = useState<string>("");
  const [newPassword, setNewPassword] = useState("");
  const [view, setView] = useState<"menu" | "orders">("menu");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("reset");
    if (token) {
      setResetToken(token);
      setTab("reset");
      setActivePanel("account");
    }
  }, [setActivePanel]);

  useEffect(() => {
    if (!open) {
      setError(null);
      setInfo(null);
      setView("menu");
    }
  }, [open]);

  const loadOrders = async () => {
    setView("orders");
    setOrdersLoading(true);
    try {
      const res = await fetch("/api/user/orders");
      if (res.ok) {
        const data = (await res.json()) as { orders?: OrderRecord[] };
        setOrders(data.orders ?? []);
      }
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError("Invalid email or password.");
    } else {
      closePanels();
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not register.");
        setLoading(false);
        return;
      }
      await signIn("credentials", { email, password, redirect: false });
      setLoading(false);
      closePanels();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Failed to send reset link.");
    } else {
      setInfo(data.message || "Reset link sent.");
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, password: newPassword }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Could not reset password.");
    } else {
      setInfo("Password updated! You can now sign in with your new password.");
      setNewPassword("");
      setTab("signin");
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  return (
    <FocusTrapModal
      open={open}
      onClose={closePanels}
      ariaLabel="Account"
      backdropClassName="bg-black/50 items-center justify-center p-4"
      containerClassName="relative w-full max-w-md rounded-2xl border border-[#6E0C10]/20 bg-[#FAF1DF] p-6 text-[#2D1214] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#6E0C10]/15 pb-3">
        <div className="flex items-center gap-2 text-[#6E0C10]">
          <User className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-serif text-xl font-semibold">
            {session?.user ? "Your Café Account" : "Welcome to the Café"}
          </h2>
        </div>
        <button
          type="button"
          onClick={closePanels}
          aria-label="Close account modal"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#6E0C10] hover:bg-[#6E0C10]/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {session?.user ? (
        <div className="mt-4">
          <p className="text-sm text-[#6B4C4E]">
            Signed in as <span className="font-semibold text-[#2D1214]">{session.user.email}</span>
          </p>

          {view === "menu" ? (
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => setActivePanel("wishlist")}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[#6E0C10]/15 bg-[#EFE6D8] px-4 py-3 text-left text-sm font-medium text-[#6E0C10] hover:bg-[#DFA5A0]/25"
              >
                <Heart className="h-4 w-4" aria-hidden="true" />
                My wishlist
              </button>
              <button
                type="button"
                onClick={loadOrders}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[#6E0C10]/15 bg-[#EFE6D8] px-4 py-3 text-left text-sm font-medium text-[#6E0C10] hover:bg-[#DFA5A0]/25"
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                My orders
              </button>
              <button
                type="button"
                onClick={() => signOut({ redirect: false })}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[#85150F]/20 px-4 py-3 text-left text-sm font-medium text-[#85150F] hover:bg-[#85150F]/10"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setView("menu")}
                className="mb-3 text-xs font-semibold text-[#6E0C10] underline"
              >
                ← Back to account
              </button>
              {ordersLoading ? (
                <p className="py-6 text-center text-sm text-[#6B4C4E]">Loading your orders…</p>
              ) : orders.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#6B4C4E]">
                  No orders found for this account yet.
                </p>
              ) : (
                <ul className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {orders.map((o) => (
                    <li
                      key={o.orderId}
                      className="rounded-xl border border-[#6E0C10]/15 bg-[#EFE6D8] p-3 text-sm"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#6E0C10]">
                        <span>{o.orderId}</span>
                        <span className="rounded-full bg-[#FAF1DF] px-2 py-0.5 text-xs">
                          {o.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#6B4C4E]">
                        {new Date(o.timestamp).toLocaleDateString()} · ₹
                        {o.total.toLocaleString("en-IN")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4">
          <p className="mb-4 text-xs text-[#6B4C4E]">
            Accounts are optional — you can browse, save to your wishlist, and check out as a guest.
          </p>

          <div className="mb-4 flex gap-2 rounded-full bg-[#EFE6D8] p-1">
            <button
              type="button"
              onClick={() => {
                setTab("signin");
                setError(null);
              }}
              className={`min-h-[38px] flex-1 rounded-full text-sm font-medium ${
                tab === "signin" ? "bg-[#6E0C10] text-[#FAF1DF]" : "text-[#6E0C10]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError(null);
              }}
              className={`min-h-[38px] flex-1 rounded-full text-sm font-medium ${
                tab === "register" ? "bg-[#6E0C10] text-[#FAF1DF]" : "text-[#6E0C10]"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="mb-3 rounded-lg bg-[#85150F]/10 p-2.5 text-xs font-medium text-[#85150F]">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-3 rounded-lg bg-[#6E0C10]/10 p-2.5 text-xs font-medium text-[#6E0C10]">
              {info}
            </div>
          )}

          {tab === "signin" && (
            <form onSubmit={handleSignIn} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#6E0C10]/25 bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium" htmlFor="auth-pass">
                  Password
                </label>
                <input
                  id="auth-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#6E0C10]/25 bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] w-full rounded-full bg-[#6E0C10] py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F] disabled:opacity-60"
              >
                {loading ? "Signing in…" : "Sign in"}
              </button>
              <button
                type="button"
                onClick={() => setTab("forgot")}
                className="block w-full text-center text-xs text-[#6B4C4E] underline"
              >
                Forgot password?
              </button>
            </form>
          )}

          {tab === "register" && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium" htmlFor="reg-name">
                  Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#6E0C10]/25 bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium" htmlFor="reg-email">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#6E0C10]/25 bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium" htmlFor="reg-pass">
                  Password (min 8 characters)
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#6E0C10]/25 bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] w-full rounded-full bg-[#6E0C10] py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F] disabled:opacity-60"
              >
                {loading ? "Creating account…" : "Create account"}
              </button>
            </form>
          )}

          {tab === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium" htmlFor="forgot-email">
                  Your account email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#6E0C10]/25 bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] w-full rounded-full bg-[#6E0C10] py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
              >
                {loading ? "Sending…" : "Send reset link"}
              </button>
              <button
                type="button"
                onClick={() => setTab("signin")}
                className="block w-full text-center text-xs text-[#6B4C4E] underline"
              >
                Back to sign in
              </button>
            </form>
          )}

          {tab === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium" htmlFor="reset-pass">
                  New password (min 8 characters)
                </label>
                <input
                  id="reset-pass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#6E0C10]/25 bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] w-full rounded-full bg-[#6E0C10] py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
              >
                {loading ? "Updating…" : "Set New Password"}
              </button>
            </form>
          )}

          {googleEnabled && tab !== "forgot" && tab !== "reset" && (
            <div className="mt-4 border-t border-[#6E0C10]/15 pt-4">
              <button
                type="button"
                onClick={() => signIn("google")}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#6E0C10]/30 bg-white px-4 py-2 text-sm font-medium text-[#2D1214] hover:bg-[#EFE6D8]"
              >
                Continue with Google
              </button>
            </div>
          )}
        </div>
      )}
    </FocusTrapModal>
  );
}
