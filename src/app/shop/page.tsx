import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Browse individual postcards, stickers, bookmarks, word search cards, punchcards, and art prints from The Crumbs Club.",
};

export default function ShopRedirectPage() {
  redirect("/#shop");
}
