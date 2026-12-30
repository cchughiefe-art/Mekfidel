import { Suspense } from "react";
import ProductsClient from "./products-client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Products",
  description:
    "Browse replacement screens, repair tools and spare parts from Mekfidel Communication Ltd, with delivery across Nigeria.",
  alternates: { canonical: "/products" },
};

// ISR shell; the catalogue itself is client-fetched with its own fallbacks.
export const revalidate = 300;

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="container-custom py-8" aria-busy="true">
          <div className="h-10 w-48 animate-pulse rounded-lg bg-gray-200" />
          <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-2xl bg-gray-200" />
            ))}
          </div>
          <span className="sr-only">Loading products…</span>
        </div>
      }
    >
      <ProductsClient />
    </Suspense>
  );
}
