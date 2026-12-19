import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <img
        src="/brand/logo-roundel.webp"
        alt="The Crumbs Club emblem"
        className="mb-6 h-24 w-24 rounded-full border-2 border-[#D08F33] object-cover shadow"
      />
      <p className="font-script text-2xl text-[#85150F]">404 — Table not found</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-[#6E0C10]">
        This corner of the café is still baking.
      </h1>
      <p className="mt-3 text-sm text-[#6B4C4E]">
        The page you’re looking for might have moved, or perhaps it was just a daydream.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-full bg-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
        >
          Back to Café Home
        </Link>
        <Link
          href="/#shop"
          className="inline-flex min-h-[44px] items-center rounded-full border border-[#6E0C10] px-6 py-3 text-sm font-semibold text-[#6E0C10] hover:bg-[#6E0C10]/5"
        >
          Visit the Shop
        </Link>
      </div>
    </section>
  );
}
