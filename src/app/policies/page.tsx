import Link from "next/link";
import { getSiteContent } from "@/lib/site-content";

export const revalidate = 300;

export const metadata = {
  title: "Shipping & Policies",
};

export default async function PoliciesPage() {
  const content = await getSiteContent();

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <p className="font-script text-xl text-[#85150F]">Café House Rules</p>
      <h1 className="mt-1 font-serif text-3xl font-bold text-[#6E0C10]">
        Shipping &amp; Policies
      </h1>

      <div className="mt-8 space-y-6 rounded-2xl border border-[#6E0C10]/15 bg-[#EFE6D8] p-6 text-sm leading-relaxed text-[#2D1214]">
        {content.policies.map((p) => (
          <div key={p.id}>
            <h2 className="font-serif text-lg font-semibold text-[#6E0C10]">{p.title}</h2>
            <p className="mt-2 whitespace-pre-line">{p.body}</p>
          </div>
        ))}
      </div>

      <Link
        href="/"
        className="mt-8 inline-flex min-h-[44px] items-center rounded-full bg-[#6E0C10] px-6 py-2.5 text-sm font-semibold text-[#FAF1DF] hover:bg-[#85150F]"
      >
        ← Back to Home
      </Link>
    </div>
  );
}
