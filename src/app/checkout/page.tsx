import React from "react";
import type { Metadata } from "next";
import { getCatalogue } from "@/lib/catalogue";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
};

export default async function CheckoutPage() {
  const catalogue = await getCatalogue();

  return (
    <CheckoutClient
      shippingFlat={catalogue.settings.shipping_flat}
      upiId={catalogue.settings.upi_id}
    />
  );
}
