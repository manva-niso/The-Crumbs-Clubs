"use client";

import React from "react";
import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <p className="font-script text-2xl text-[#85150F]">500 — Spilled coffee</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-[#6E0C10]">
        Something went a little awry in the kitchen.
      </h1>
      <p className="mt-3 text-sm text-[#6B4C4E]">
        Please try refreshing this page, or head back to the front counter.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex min-h-[44px] items-center rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-full border border-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#6E0C10]"
        >
          Go home
        </Link>
      </div>
    </section>
  );
}
