/**
 * Editable site copy & non-secret configuration [CONFIG]
 * All [PLACEHOLDER] text is clearly marked so the owner can replace it later.
 */

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const SITE_CONFIG = {
  brandName: "The Crumbs Club",
  tagline: "A little happy mail, served with love.",
  siteDescription:
    "Monthly prints, letters & little goodies for slow mornings and softer days. An imaginary book café delivered through paper.",
  navLinks: [
    { label: "Home", href: "/#home", anchor: "home" },
    { label: "About us", href: "/#about", anchor: "about" },
    { label: "Packs", href: "/#packs", anchor: "packs" },
    { label: "Shop", href: "/#shop", anchor: "shop" },
    { label: "Connect", href: "/#connect", anchor: "connect" },
  ] as const,
  hero: {
    headline: "A little happy mail, served with love.",
    writeUp:
      "Monthly prints, letters & little goodies for slow mornings and softer days. The Crumbs Club is an imaginary book café delivered through paper: a monthly themed bundle of illustrated prints, a letter from the café and small collectible extras.",
    primaryCta: { label: "Choose your package", href: "#packs" },
    secondaryCta: { label: "Explore individual prints", href: "#shop" },
  },
  about: {
    eyebrow: "Behind the counter",
    heading: "An imaginary book café, folded into an envelope.",
    paragraphs: [
      "The Crumbs Club began with a simple wish: what if your favourite quiet corner café could arrive in your letterbox once a month? Somewhere warm with the smell of buttered toast, soft lamplight, and unhurried mornings.",
      "Every edition is illustrated and curated around a cosy monthly theme — a heartfelt letter from the café, textured postcards, stickers, bookmarks, and little paper ephemera meant to be tucked into books, pinned above desks, or shared with someone you love.",
      "No rush, no algorithms, no luxury pretension — just slow-living paper goods made for bookish days and softer afternoons.",
    ],
    signature: "With warm crumbs & paper ink, Tara",
  },
  packs: {
    heading: "Today’s Café Menu",
    subheading: "Monthly happy mail bundles — order one month at a time, no auto-renew.",
    footnote: "Monthly price. Shipping is added at checkout.",
    shopCtaLabel: "Want individual pieces? Visit the shop",
    shopCtaHref: "#shop",
  },
  connect: {
    heading: "Leave a note at the counter",
    subheading:
      "Questions about an order, custom ideas, or just want to say hello? Drop us a letter below.",
    successMessage: "Your note is on its way to the café ♥",
  },
  placeholders: {
    wordmarkLabel: "The Crumbs Club",
    contactEmail: "tarunikag@gmail.com",
    instagramHandle: "@thecrumbsclub",
    instagramUrl: "https://instagram.com/thecrumbsclub",
    shippingPolicyText:
      "Orders are packed by hand in protective paper mailers. Monthly packs ship in batches, and individual shop orders dispatch within 3–5 working days after payment verification.",
    upiId: "7838212311@pthdfc",
    upiQrImage: "/placeholders/upi-qr-placeholder.svg",
  },
  faqs: [
    {
      id: "included",
      question: "What is included in each package?",
      answer:
        "Soft Crumbs includes a letter from the café, an illustrated postcard, and freebie stickers. Sweet Crumbs adds a full sticker sheet and collectible bookmark. Midnight Craving includes everything plus an ephemera pack (word search, bill-style receipt, and sticker menu).",
    },
    {
      id: "theme",
      question: "Does the theme change each month?",
      answer:
        "Yes! Each month features a brand-new cosy café story, fresh illustrations, and seasonal paper goodies.",
    },
    {
      id: "shipping",
      question: "Is shipping included?",
      answer:
        "Monthly pack prices do not include shipping. Shipping is calculated at checkout (currently set as a placeholder rate).",
    },
    {
      id: "payment",
      question: "How do I pay?",
      answer:
        "After you place your order, you'll see our UPI ID and QR code along with your unique Order ID. Pay via your UPI app, include the Order ID in the payment note, and submit your UPI transaction/reference ID on the page. We verify every payment manually and email you once confirmed.",
    },
    {
      id: "dispatch",
      question: "When will my order be dispatched?",
      answer:
        "[PLACEHOLDER] Monthly packs are dispatched in batches during the first week of the cycle, and individual shop orders ship within 3–5 working days after payment verification.",
    },
    {
      id: "individual",
      question: "Can I buy individual prints?",
      answer:
        "Yes! Visit our Shop page to browse individual postcards, stickers, bookmarks, word search cards, punchcards, and art prints.",
    },
    {
      id: "damaged",
      question: "What if my parcel is damaged or missing?",
      answer:
        "Write to us through the Connect form or our contact email with your Order ID and a photo if damaged, and we'll happily sort out a replacement.",
    },
    {
      id: "renewal",
      question: "Is renewal automatic?",
      answer:
        "No — each pack purchase is a one-month order with no automatic renewal. You choose whenever you'd like another parcel.",
    },
  ] satisfies FaqItem[],
};
