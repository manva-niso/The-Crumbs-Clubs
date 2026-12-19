"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import type { MediaAssetRecord } from "@/lib/db";
import type { EditableSiteContent } from "@/lib/site-content";
import type { OrderRecord, OrderStatus } from "@/lib/types";

type AdminTab = "copy" | "media" | "sheets" | "orders";

export function AdminClient({
  initialAuthed,
  initialContent,
  spreadsheetId,
  catalogueCounts,
  integrations,
}: {
  initialAuthed: boolean;
  initialContent: EditableSiteContent;
  spreadsheetId: string;
  catalogueCounts: { categories: number; items: number; packs: number };
  integrations: {
    neonDb: boolean;
    neonS3: boolean;
    sheets: boolean;
    resendEmail: boolean;
    googleOAuth: boolean;
  };
}) {
  const [authed, setAuthed] = useState(initialAuthed);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>("copy");
  const [content, setContent] = useState<EditableSiteContent>(initialContent);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [assets, setAssets] = useState<MediaAssetRecord[]>([]);
  const [uploadPreset, setUploadPreset] = useState<"product" | "banner">("product");
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const loadMedia = async () => {
    const res = await fetch("/api/admin/upload");
    if (res.ok) {
      const data = (await res.json()) as { assets?: MediaAssetRecord[] };
      setAssets(data.assets ?? []);
    }
  };

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await fetch("/api/admin/orders");
      if (res.ok) {
        const data = (await res.json()) as { orders?: OrderRecord[] };
        setOrders(data.orders ?? []);
      }
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (authed) {
      void loadMedia();
      void loadOrders();
    }
  }, [authed]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    setAuthLoading(false);
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setAuthError(d.error || "Incorrect password.");
      return;
    }
    setPasscode("");
    setAuthed(true);
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthed(false);
  };

  const handleSaveContent = async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        setSaveMsg("Saved! All changes are now live on the website.");
      } else {
        setSaveMsg("Error saving changes. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadErr(null);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("preset", uploadPreset);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = (await res.json()) as { asset?: MediaAssetRecord; error?: string };
        if (!res.ok || !data.asset) {
          setUploadErr(data.error || `Failed to upload ${file.name}`);
        } else {
          setAssets((prev) => [data.asset!, ...prev]);
        }
      }
    } finally {
      setUploading(false);
    }
  };

  const copyUrl = async (id: string, url: string) => {
    const full = url.startsWith("/") ? `${window.location.origin}${url}` : url;
    await navigator.clipboard.writeText(full);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleDeleteAsset = async (id: string) => {
    const res = await fetch(`/api/admin/upload?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setAssets((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status }),
    });
    if (res.ok) {
      const data = (await res.json()) as { order?: OrderRecord };
      if (data.order) {
        setOrders((prev) => prev.map((o) => (o.orderId === orderId ? data.order! : o)));
      }
    }
  };

  const handleSyncSheet = async () => {
    setSyncMsg("Syncing Google Sheet…");
    const res = await fetch("/api/admin/orders", { method: "POST" });
    if (res.ok) {
      setSyncMsg("Google Sheet cache refreshed! Refresh the site to see changes.");
    } else {
      setSyncMsg("Sync failed.");
    }
  };

  if (!authed) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
        <form
          onSubmit={handleLogin}
          className="w-full rounded-3xl border border-[#6E0C10]/20 bg-[#EFE6D8] p-7 shadow-xl"
        >
          <div className="flex items-center gap-2.5 text-[#6E0C10]">
            <Lock className="h-5 w-5" />
            <h1 className="font-serif text-2xl font-bold">Café Admin Portal</h1>
          </div>
          <p className="mt-2 text-xs text-[#6B4C4E]">
            Enter your admin password to edit website text, upload photos, and manage orders.
          </p>

          {authError && (
            <div className="mt-4 rounded-xl bg-[#85150F]/10 p-3 text-xs font-medium text-[#85150F]">
              {authError}
            </div>
          )}

          <div className="mt-5">
            <label htmlFor="admin-pass" className="mb-1 block text-xs font-semibold text-[#6E0C10]">
              Admin Password
            </label>
            <input
              id="admin-pass"
              type="password"
              required
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-4 py-3 text-sm"
              placeholder="Enter password"
            />
          </div>

          <button
            type="submit"
            disabled={authLoading}
            className="mt-5 min-h-[44px] w-full rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F] disabled:opacity-60"
          >
            {authLoading ? "Signing in…" : "Unlock Admin"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#6E0C10]/15 pb-5">
        <div>
          <p className="font-script text-xl text-[#85150F]">Private Owner Controls</p>
          <h1 className="font-serif text-3xl font-bold text-[#6E0C10]">
            The Crumbs Club — Admin
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#6E0C10]/30 bg-white px-4 py-2 text-xs font-semibold text-[#6E0C10] hover:bg-[#EFE6D8]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Live Site
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#85150F]/30 px-4 py-2 text-xs font-semibold text-[#85150F] hover:bg-[#85150F]/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ["copy", "Site Copy & FAQs"],
            ["media", "Media & Photo Uploader"],
            ["sheets", "Google Sheet Sync"],
            ["orders", `Orders (${orders.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[44px] rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              tab === key
                ? "bg-[#6E0C10] text-[#FAF1DF]"
                : "border border-[#6E0C10]/20 bg-[#EFE6D8] text-[#6E0C10] hover:bg-[#DFA5A0]/30"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: SITE COPY & FAQS */}
      {tab === "copy" && (
        <div className="mt-6 space-y-8">
          <div className="sticky top-24 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#6E0C10]/20 bg-[#EFE6D8]/95 p-4 shadow backdrop-blur-sm">
            <span className="text-xs font-medium text-[#6B4C4E]">
              {saveMsg || "Edit any text or image URL below and click Save to publish instantly."}
            </span>
            <button
              type="button"
              onClick={handleSaveContent}
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save All Changes"}
            </button>
          </div>

          {/* Brand */}
          <section className="space-y-4 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/60 p-6">
            <h2 className="font-serif text-xl font-bold text-[#6E0C10]">Brand &amp; Header</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Brand Name
                <input
                  value={content.brand.brandName}
                  onChange={(e) =>
                    setContent({ ...content, brand: { ...content.brand, brandName: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Tagline
                <input
                  value={content.brand.tagline}
                  onChange={(e) =>
                    setContent({ ...content, brand: { ...content.brand, tagline: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Logo Roundel Image URL
                <input
                  value={content.brand.logoRoundel}
                  onChange={(e) =>
                    setContent({ ...content, brand: { ...content.brand, logoRoundel: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Instagram Link URL
                <input
                  value={content.brand.instagramUrl}
                  onChange={(e) =>
                    setContent({ ...content, brand: { ...content.brand, instagramUrl: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
            </div>
          </section>

          {/* Hero */}
          <section className="space-y-4 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/60 p-6">
            <h2 className="font-serif text-xl font-bold text-[#6E0C10]">Home Hero</h2>
            <label className="block text-xs font-semibold text-[#6E0C10]">
              Headline
              <input
                value={content.hero.headline}
                onChange={(e) =>
                  setContent({ ...content, hero: { ...content.hero, headline: e.target.value } })
                }
                className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#6E0C10]">
              Intro Paragraph
              <textarea
                rows={3}
                value={content.hero.writeUp}
                onChange={(e) =>
                  setContent({ ...content, hero: { ...content.hero, writeUp: e.target.value } })
                }
                className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Primary Button
                <input
                  value={content.hero.primaryCtaLabel}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      hero: { ...content.hero, primaryCtaLabel: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Secondary Button
                <input
                  value={content.hero.secondaryCtaLabel}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      hero: { ...content.hero, secondaryCtaLabel: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Backdrop Image URL
                <input
                  value={content.hero.backdropImage}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      hero: { ...content.hero, backdropImage: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
            </div>
          </section>

          {/* About Us */}
          <section className="space-y-4 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/60 p-6">
            <h2 className="font-serif text-xl font-bold text-[#6E0C10]">About Us</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Eyebrow
                <input
                  value={content.about.eyebrow}
                  onChange={(e) =>
                    setContent({ ...content, about: { ...content.about, eyebrow: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Heading
                <input
                  value={content.about.heading}
                  onChange={(e) =>
                    setContent({ ...content, about: { ...content.about, heading: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6E0C10]">Paragraphs</span>
                <button
                  type="button"
                  onClick={() =>
                    setContent({
                      ...content,
                      about: { ...content.about, paragraphs: [...content.about.paragraphs, ""] },
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#6E0C10] underline"
                >
                  <Plus className="h-3.5 w-3.5" /> Add paragraph
                </button>
              </div>
              {content.about.paragraphs.map((p, idx) => (
                <div key={idx} className="flex gap-2">
                  <textarea
                    rows={2}
                    value={p}
                    onChange={(e) => {
                      const next = [...content.about.paragraphs];
                      next[idx] = e.target.value;
                      setContent({ ...content, about: { ...content.about, paragraphs: next } });
                    }}
                    className="w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2 text-sm text-[#2D1214]"
                  />
                  <button
                    type="button"
                    aria-label="Remove paragraph"
                    onClick={() => {
                      const next = content.about.paragraphs.filter((_, i) => i !== idx);
                      setContent({ ...content, about: { ...content.about, paragraphs: next } });
                    }}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#85150F] hover:bg-[#85150F]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <label className="block text-xs font-semibold text-[#6E0C10]">
              Signature
              <input
                value={content.about.signature}
                onChange={(e) =>
                  setContent({ ...content, about: { ...content.about, signature: e.target.value } })
                }
                className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
              />
            </label>
          </section>

          {/* Packs & Shop & Connect */}
          <section className="space-y-4 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/60 p-6">
            <h2 className="font-serif text-xl font-bold text-[#6E0C10]">
              Packs, Shop &amp; Connect Copy
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Packs Heading
                <input
                  value={content.packs.heading}
                  onChange={(e) =>
                    setContent({ ...content, packs: { ...content.packs, heading: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Packs Footnote
                <input
                  value={content.packs.footnote}
                  onChange={(e) =>
                    setContent({ ...content, packs: { ...content.packs, footnote: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Shop Heading
                <input
                  value={content.shop.heading}
                  onChange={(e) =>
                    setContent({ ...content, shop: { ...content.shop, heading: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Shop Scene Image URL
                <input
                  value={content.shop.sceneImage}
                  onChange={(e) =>
                    setContent({ ...content, shop: { ...content.shop, sceneImage: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Connect Heading
                <input
                  value={content.connect.heading}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      connect: { ...content.connect, heading: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#6E0C10]">
                Connect Success Message
                <input
                  value={content.connect.successMessage}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      connect: { ...content.connect, successMessage: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#6E0C10]/20 bg-white px-3 py-2.5 text-sm font-normal text-[#2D1214]"
                />
              </label>
            </div>
          </section>

          {/* FAQs */}
          <section className="space-y-4 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/60 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#6E0C10]">FAQs</h2>
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    faqs: [
                      ...content.faqs,
                      { id: `faq-${Date.now()}`, question: "New question", answer: "" },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-full bg-[#6E0C10] px-3.5 py-1.5 text-xs font-semibold text-[#FAF1DF]"
              >
                <Plus className="h-3.5 w-3.5" /> Add FAQ
              </button>
            </div>
            <div className="space-y-3">
              {content.faqs.map((faq, idx) => (
                <div
                  key={faq.id}
                  className="space-y-2 rounded-xl border border-[#6E0C10]/15 bg-white p-3.5"
                >
                  <div className="flex gap-2">
                    <input
                      value={faq.question}
                      onChange={(e) => {
                        const next = [...content.faqs];
                        next[idx] = { ...faq, question: e.target.value };
                        setContent({ ...content, faqs: next });
                      }}
                      className="w-full rounded-lg border border-[#6E0C10]/20 px-3 py-1.5 text-sm font-semibold text-[#6E0C10]"
                    />
                    <button
                      type="button"
                      aria-label="Delete FAQ"
                      onClick={() =>
                        setContent({
                          ...content,
                          faqs: content.faqs.filter((_, i) => i !== idx),
                        })
                      }
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#85150F] hover:bg-[#85150F]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...content.faqs];
                      next[idx] = { ...faq, answer: e.target.value };
                      setContent({ ...content, faqs: next });
                    }}
                    className="w-full rounded-lg border border-[#6E0C10]/20 px-3 py-1.5 text-xs text-[#2D1214]"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Policies */}
          <section className="space-y-4 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8]/60 p-6">
            <h2 className="font-serif text-xl font-bold text-[#6E0C10]">Policies Page</h2>
            {content.policies.map((pol, idx) => (
              <div
                key={pol.id}
                className="space-y-2 rounded-xl border border-[#6E0C10]/15 bg-white p-3.5"
              >
                <input
                  value={pol.title}
                  onChange={(e) => {
                    const next = [...content.policies];
                    next[idx] = { ...pol, title: e.target.value };
                    setContent({ ...content, policies: next });
                  }}
                  className="w-full rounded-lg border border-[#6E0C10]/20 px-3 py-1.5 text-sm font-semibold text-[#6E0C10]"
                />
                <textarea
                  rows={2}
                  value={pol.body}
                  onChange={(e) => {
                    const next = [...content.policies];
                    next[idx] = { ...pol, body: e.target.value };
                    setContent({ ...content, policies: next });
                  }}
                  className="w-full rounded-lg border border-[#6E0C10]/20 px-3 py-1.5 text-xs text-[#2D1214]"
                />
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 2: MEDIA & S3 PHOTO UPLOADER */}
      {tab === "media" && (
        <div className="mt-6 space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleUploadFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? "border-[#6E0C10] bg-[#DFA5A0]/25"
                : "border-[#6E0C10]/30 bg-[#EFE6D8]"
            }`}
          >
            <ImagePlus className="mx-auto h-12 w-12 text-[#6E0C10]/70" />
            <h2 className="mt-2 font-serif text-2xl font-bold text-[#6E0C10]">
              Drag &amp; Drop Photos Here (Neon S3 `crumbs`)
            </h2>
            <p className="mt-1 text-xs text-[#6B4C4E]">
              Drop any image format (PNG, JPG, WebP, GIF, AVIF). Every image is automatically
              converted to fast WebP and sized uniformly so your layout never breaks.
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setUploadPreset("product")}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                  uploadPreset === "product"
                    ? "bg-[#6E0C10] text-[#FAF1DF]"
                    : "border border-[#6E0C10]/25 bg-white text-[#6E0C10]"
                }`}
              >
                Product / Pack Photo (800×800 Square)
              </button>
              <button
                type="button"
                onClick={() => setUploadPreset("banner")}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                  uploadPreset === "banner"
                    ? "bg-[#6E0C10] text-[#FAF1DF]"
                    : "border border-[#6E0C10]/25 bg-white text-[#6E0C10]"
                }`}
              >
                Hero / Scene Banner (Max 1600×1200)
              </button>
            </div>

            <label className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]">
              <ImagePlus className="h-4 w-4" />
              {uploading ? "Processing & uploading…" : "Choose Image(s)"}
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleUploadFiles(e.target.files)}
              />
            </label>

            {uploadErr && <p className="mt-3 text-xs font-medium text-[#85150F]">{uploadErr}</p>}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((a) => (
              <div
                key={a.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8] shadow-sm"
              >
                <div className="aspect-square w-full bg-[#FAF1DF]">
                  <img
                    src={a.url}
                    alt={a.originalName}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#6E0C10]">
                        {a.originalName}
                      </p>
                      <p className="text-[11px] text-[#6B4C4E]">
                        {a.width}×{a.height}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAsset(a.id)}
                      aria-label={`Delete ${a.originalName}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#85150F] hover:bg-[#85150F]/15"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => void copyUrl(a.id, a.url)}
                      className="flex w-full items-center justify-center gap-1 rounded-full bg-[#6E0C10] py-1.5 text-[11px] font-semibold text-[#FAF1DF]"
                    >
                      {copiedId === a.id ? (
                        <>
                          <Check className="h-3 w-3" /> Copied URL!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Sheet URL
                        </>
                      )}
                    </button>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setContent({
                            ...content,
                            brand: { ...content.brand, logoRoundel: a.url },
                          });
                          setTab("copy");
                        }}
                        className="flex-1 rounded-full border border-[#6E0C10]/25 bg-white py-1 text-[10px] font-semibold text-[#6E0C10]"
                      >
                        Set Logo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setContent({
                            ...content,
                            hero: { ...content.hero, backdropImage: a.url },
                          });
                          setTab("copy");
                        }}
                        className="flex-1 rounded-full border border-[#6E0C10]/25 bg-white py-1 text-[10px] font-semibold text-[#6E0C10]"
                      >
                        Set Hero
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: GOOGLE SHEET SYNC */}
      {tab === "sheets" && (
        <div className="mt-6 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8] p-6">
          <h2 className="font-serif text-xl font-bold text-[#6E0C10]">
            Google Sheets Catalogue &amp; Ledger
          </h2>
          <p className="mt-1 text-sm text-[#6B4C4E]">
            Currently synced: <strong>{catalogueCounts.categories}</strong> categories ·{" "}
            <strong>{catalogueCounts.items}</strong> items ·{" "}
            <strong>{catalogueCounts.packs}</strong> packs.
          </p>
          <p className="mt-2 text-xs text-[#6B4C4E]">
            When adding product photos in Google Sheets, upload them in the{" "}
            <strong>Media &amp; Photo Uploader</strong> tab, click <strong>Copy Sheet URL</strong>,
            and paste the URL into <code>image_url</code> or <code>photo_url</code>.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            {spreadsheetId && (
              <a
                href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
              >
                <ExternalLink className="h-4 w-4" />
                Open Google Sheet
              </a>
            )}
            <button
              type="button"
              onClick={handleSyncSheet}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#6E0C10] bg-white px-6 py-2.5 text-sm font-semibold text-[#6E0C10] hover:bg-[#FAF1DF]"
            >
              <RefreshCw className="h-4 w-4" />
              Sync Sheet Changes Now
            </button>
          </div>

          {syncMsg && <p className="mt-3 text-xs font-semibold text-[#6E0C10]">{syncMsg}</p>}

          <div className="mt-6 border-t border-[#6E0C10]/15 pt-5">
            <h3 className="font-serif text-base font-bold text-[#6E0C10]">
              Connected Services Status
            </h3>
            <ul className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              {[
                ["Neon Postgres DB", integrations.neonDb, "Required for accounts, media & orders"],
                ["Neon S3 Storage (crumbs)", integrations.neonS3, "Required for photo uploads"],
                ["Google Sheets CMS", integrations.sheets, "Live catalogue, messages & orders"],
                ["Resend Emails", integrations.resendEmail, "Add RESEND_API_KEY in Vercel to send real emails"],
                ["Google Sign-In", integrations.googleOAuth, "Optional (add AUTH_GOOGLE_ID/SECRET)"],
              ].map(([label, ok, note]) => (
                <li
                  key={String(label)}
                  className="flex items-center justify-between rounded-xl border border-[#6E0C10]/15 bg-white px-3.5 py-2.5"
                >
                  <div>
                    <p className="font-semibold text-[#6E0C10]">{label}</p>
                    <p className="text-[11px] text-[#6B4C4E]">{note}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {ok ? "Connected" : "Optional / Off"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & PAYMENTS */}
      {tab === "orders" && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#6E0C10]">Recent Orders</h2>
            <button
              type="button"
              onClick={loadOrders}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#6E0C10]/25 bg-white px-4 py-1.5 text-xs font-semibold text-[#6E0C10]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {ordersLoading ? (
            <p className="py-8 text-center text-sm text-[#6B4C4E]">Loading orders…</p>
          ) : orders.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6B4C4E]">No orders yet.</p>
          ) : (
            <ul className="space-y-3">
              {orders.map((o) => (
                <li
                  key={o.orderId}
                  className="rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8] p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-serif text-base font-bold text-[#6E0C10]">
                        {o.orderId}
                      </span>{" "}
                      <span className="text-xs text-[#6B4C4E]">
                        · {o.name} ({o.phone}) · {o.email}
                      </span>
                    </div>
                    <span className="rounded-full bg-white px-3 py-0.5 text-xs font-bold text-[#6E0C10]">
                      {o.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#6B4C4E]">{o.address}</p>
                  <p className="mt-1 text-xs font-medium text-[#2D1214]">
                    {o.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")} —{" "}
                    <strong>₹{o.total.toLocaleString("en-IN")}</strong>
                  </p>
                  {o.paymentReference && (
                    <p className="mt-1 font-mono text-xs text-[#85150F]">
                      Ref: {o.paymentReference}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {o.status !== "PAID" && (
                      <button
                        type="button"
                        onClick={() => void handleOrderStatus(o.orderId, "PAID")}
                        className="rounded-full bg-[#6E0C10] px-4 py-1.5 text-xs font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
                      >
                        Mark as PAID
                      </button>
                    )}
                    {o.status !== "CANCELLED" && (
                      <button
                        type="button"
                        onClick={() => void handleOrderStatus(o.orderId, "CANCELLED")}
                        className="rounded-full border border-[#85150F]/30 px-4 py-1.5 text-xs font-semibold text-[#85150F]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
