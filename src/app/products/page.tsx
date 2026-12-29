import { Suspense } from "react";
import ProductsClient from "./products-client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Products",
  description:
    "Browse replacement screens, repair tools and spare parts from Mekfidel Communication Ltd, with delivery across Nigeria.",
};

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading products...</div>}>
      <ProductsClient />
    </Suspense>
  );
}
