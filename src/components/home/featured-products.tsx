"use client";

import { useQuery } from "@tanstack/react-query";
import { ProductCard } from "@/components/ui/product-card";
import { useCart } from "@/providers/cart-provider";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { ArrowRight, ClipboardCheck } from "lucide-react";
import type { Product } from "@/types";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";

export function FeaturedProducts({
  title,
  subtitle,
}: { title?: string; subtitle?: string } = {}) {
  const { addItem } = useCart();
  const supabase = createClient();

  const { data: products, isLoading, error, refetch } = useQuery({
    queryKey: ["featured-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select(
          `
          *,
          category:categories(*),
          brand:brands(*)
        `,
        )
        .eq("is_featured", true)
        .eq("is_active", true)
        .limit(8);
      if (error) throw error;
      return data as Product[];
    },
  });

  const handleAddToCart = (product: Product) => {
    if (
      product.availability === "out_of_stock" ||
      (product.availability !== "pre_order" && product.stock === 0)
    ) {
      toast.error("This product is currently out of stock");
      return;
    }
    addItem(product);
    toast.success(`${product.name} added to cart`);
  };

  return (
    <section className="section-padding bg-slate-50">
      <div className="container-custom">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow mb-3">Selected for you</p>
            <h2 className="section-title">{title || "Featured Products"}</h2>
            <p className="section-subtitle">
              {subtitle || "Explore selected parts and tools."}
            </p>
          </div>
          <Link
            href="/products"
            className="btn-outline hidden shrink-0 sm:inline-flex"
          >
            View All
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid min-h-[320px] grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="skeleton aspect-square" />
                <div className="skeleton h-4 w-3/4 rounded-lg" />
                <div className="skeleton h-4 w-1/3 rounded-lg" />
              </div>
            ))}
            <span className="sr-only">Loading featured products…</span>
          </div>
        ) : error ? (
          <CatalogueUnavailable onRetry={() => void refetch()} />
        ) : !products || products.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100">
              <SmartphoneIcon className="h-10 w-10" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Featured picks are being updated
            </h3>
            <p className="mx-auto mt-2 max-w-md leading-relaxed text-slate-600">
              Browse the full catalogue, or check which screen fits your
              phone and we will confirm availability before you pay.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/products" className="btn-primary">
                Browse all products
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link href="/phone-screen-compatibility" className="btn-outline">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                Check compatibility
              </Link>
            </div>
          </div>
        ) : (
          <div
            className={
              products.length <= 2
                ? "mx-auto grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6"
                : "grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4"
            }
          >
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>
        )}

        <div className="text-center mt-10 sm:hidden">
          <Link
            href="/products"
            className="btn-primary inline-flex items-center gap-2"
          >
            View All Products
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function SmartphoneIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"
      />
    </svg>
  );
}
