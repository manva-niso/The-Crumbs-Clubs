"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AtSign, Mail, Send } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import type { EditableSiteContent } from "@/lib/site-content";

gsap.registerPlugin(ScrollTrigger);

export function ConnectSection({
  contactEmail,
  instagram,
  instagramUrl = SITE_CONFIG.placeholders.instagramUrl,
  content,
}: {
  contactEmail?: string;
  instagram?: string;
  instagramUrl?: string;
  content?: EditableSiteContent["connect"];
}) {
  const heading = content?.heading ?? SITE_CONFIG.connect.heading;
  const subheading = content?.subheading ?? SITE_CONFIG.connect.subheading;
  const successMessage = content?.successMessage ?? SITE_CONFIG.connect.successMessage;
  const sectionRef = useRef<HTMLElement | null>(null);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mqReduced.matches) return;
    const section = sectionRef.current;
    if (!section) return;
    const ctx = gsap.context(() => {
      const reveals = section.querySelectorAll("[data-reveal]");
      gsap.fromTo(
        reveals,
        { opacity: 0, y: 36 },
        {
          opacity: 1,
          y: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: section,
            start: "top 82%",
            once: true,
          },
        }
      );
    }, section);
    return () => ctx.revert();
  }, []);

  const emailDisplay = contactEmail || SITE_CONFIG.placeholders.contactEmail;
  const igDisplay = instagram || SITE_CONFIG.placeholders.instagramHandle;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetch("/api/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          age: age.trim() === "" ? "" : Number(age),
          email,
          message,
          website,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not send your note. Please try again.");
      } else {
        setSuccess(true);
        setName("");
        setAge("");
        setEmail("");
        setMessage("");
      }
    } catch {
      setError("Network error while sending your note. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="connect" ref={sectionRef} className="bg-[#FAF1DF] py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* Gingham accent border frame */}
        <div data-reveal className="gingham-accent rounded-3xl p-3 sm:p-5 shadow-md">
          <div className="rounded-2xl border border-[#6E0C10]/15 bg-[#FAF1DF] p-6 sm:p-10">
            <div className="text-center">
              <p className="font-script text-2xl text-[#85150F]">Say Hello</p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-[#6E0C10]">
                {heading}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm text-[#6B4C4E]">
                {subheading}
              </p>
            </div>

            {success && (
              <div
                role="status"
                className="mt-6 rounded-2xl border border-[#6E0C10]/20 bg-[#EFE6D8] p-4 text-center font-serif text-base font-semibold text-[#6E0C10]"
              >
                {successMessage}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-6 rounded-2xl border border-[#85150F]/30 bg-[#85150F]/10 p-4 text-sm font-medium text-[#85150F]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="connect-website">Website</label>
                <input
                  id="connect-website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="connect-name"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#6E0C10]"
                  >
                    Name *
                  </label>
                  <input
                    id="connect-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-4 py-3 text-sm text-[#2D1214]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="connect-age"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#6E0C10]"
                  >
                    Age (optional)
                  </label>
                  <input
                    id="connect-age"
                    type="number"
                    min={5}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g. 24"
                    className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-4 py-3 text-sm text-[#2D1214]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="connect-email"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#6E0C10]"
                >
                  Email *
                </label>
                <input
                  id="connect-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-4 py-3 text-sm text-[#2D1214]"
                />
              </div>

              <div>
                <label
                  htmlFor="connect-message"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#6E0C10]"
                >
                  What would you like to talk about? *
                </label>
                <textarea
                  id="connect-message"
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your note here (10–1000 characters)…"
                  className="w-full rounded-xl border border-[#6E0C10]/25 bg-white px-4 py-3 text-sm text-[#2D1214]"
                />
              </div>

              <div className="flex flex-col items-center justify-between gap-4 pt-2 sm:flex-row">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#6E0C10] px-7 py-3 text-sm font-semibold text-[#FAF1DF] transition hover:bg-[#85150F] disabled:opacity-60 sm:w-auto"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {submitting ? "Sending your note…" : "Send note to the café"}
                </button>

                <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#6B4C4E]">
                  <a
                    href={`mailto:${emailDisplay.replace(/\s*\[PLACEHOLDER\]/i, "")}`}
                    className="inline-flex items-center gap-1.5 underline hover:text-[#6E0C10]"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    {emailDisplay}
                  </a>
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 underline hover:text-[#6E0C10]"
                  >
                    <AtSign className="h-3.5 w-3.5" aria-hidden="true" />
                    {igDisplay}
                  </a>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
