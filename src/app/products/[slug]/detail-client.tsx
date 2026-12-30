"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/utils/format";
import { useCart } from "@/providers/cart-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/error-state";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import {
  ShoppingCart,
  Minus,
  Plus,
  Check,
  Truck,
  Shield,
  RotateCcw,
  ClipboardCheck,
  ChevronLeft,
  Share2,
} from "lucide-react";
import { ProductCard } from "@/components/ui/product-card";
import Link from "next/link";
import toast from "react-hot-toast";
import type { Product } from "@/types";

export default function ProductDetailPage({
  initialProduct,
}: {
  initialProduct: Product;
}) {
  const params = useParams();
  const supabase = createClient();
  const { addItem, openCart } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  const {
    data: product,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["product", params.slug],
    initialData: initialProduct,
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
        .eq("slug", params.slug)
        .single();
      if (error) throw error;

      // Increment view count
      try {
        await fetch("/api/views", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "product", id: data.id }),
        });
      } catch {}

      return data as Product;
    },
  });

  const { data: relatedProducts } = useQuery({
    queryKey: ["related-products", product?.category_id, product?.id],
    queryFn: async () => {
      if (!product?.category_id) return [];
      const { data, error: queryError1 } = await supabase
        .from("products")
        .select("*")
        .eq("category_id", product.category_id)
        .neq("id", product.id)
        .eq("is_active", true)
        .limit(4);
      if (queryError1) throw queryError1;
      return data as Product[];
    },
    enabled: !!product?.category_id,
  });

  if (isLoading)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  if (error)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <ErrorState onRetry={refetch} />
      </div>
    );
  if (!product)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">Product not found</p>
      </div>
    );

  const inStock =
    product.availability === "pre_order" ||
    (product.availability === "in_stock" && product.stock > 0);
  const images = product.images?.length ? product.images : [];

  const handleAddToCart = () => {
    if (!inStock) {
      toast.error("This product is currently out of stock");
      return;
    }
    addItem(product, quantity);
    toast.success(`${quantity} × ${product.name} added to cart`);
  };

  const handleBuyNow = () => {
    handleAddToCart();
    openCart();
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="border-b border-slate-100 bg-slate-50">
        <div className="container-custom py-4">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
            <Link href="/" className="rounded px-1 py-0.5 transition hover:text-blue-700">
              Home
            </Link>
            <ChevronLeft className="h-3.5 w-3.5 rotate-180 text-slate-400" aria-hidden="true" />
            <Link href="/products" className="rounded px-1 py-0.5 transition hover:text-blue-700">
              Products
            </Link>
            {product.category && (
              <>
                <ChevronLeft className="h-3.5 w-3.5 rotate-180 text-slate-400" aria-hidden="true" />
                <Link
                  href={`/products?category=${product.category.id}`}
                  className="rounded px-1 py-0.5 transition hover:text-blue-700"
                >
                  {product.category.name}
                </Link>
              </>
            )}
            <ChevronLeft className="h-3.5 w-3.5 rotate-180 text-slate-400" aria-hidden="true" />
            <span className="font-semibold text-slate-900" aria-current="page">
              {product.name}
            </span>
          </nav>
        </div>
      </div>

      <div className="container-custom py-8 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          {/* Image Gallery */}
          <div className="space-y-4">
            <div className="relative aspect-square overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-50 shadow-card">
              {images[selectedImage] ? (
                <OptimizedImage
                  src={images[selectedImage]}
                  alt={product.name}
                  priority
                  sizes="(max-width: 1024px) 100vw, 640px"
                  className="w-full h-full object-cover"
                />
              ) : (
                <PlaceholderImage text={product.name} />
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    aria-label={`View image ${idx + 1} of ${product.name}`}
                    aria-pressed={selectedImage === idx}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      selectedImage === idx
                        ? "border-blue-600 ring-4 ring-blue-600/15"
                        : "border-slate-200 opacity-80 hover:border-slate-300 hover:opacity-100"
                    }`}
                  >
                    <OptimizedImage
                      src={img}
                      alt=""
                      width={80}
                      height={80}
                      sizes="80px"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            {product.brand && (
              <p className="eyebrow">
                {product.brand.name}
              </p>
            )}

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 lg:text-4xl">
              {product.name}
            </h1>

            {/* Price */}
            <div className="flex flex-wrap items-end gap-3">
              <span className="text-4xl font-bold tabular-nums tracking-tight text-slate-900">
                {formatPrice(product.price)}
              </span>
              {Number(product.compare_price) > 0 &&
                Number(product.compare_price) > product.price && (
                  <>
                    <span className="text-xl tabular-nums text-slate-500 line-through">
                      {formatPrice(Number(product.compare_price))}
                    </span>
                    <Badge variant="danger">
                      -
                      {Math.round(
                        (1 - product.price / Number(product.compare_price)) *
                          100,
                      )}
                      %
                    </Badge>
                  </>
                )}
            </div>

            {/* Availability */}
            <div className="flex flex-wrap items-center gap-2">
              {product.availability === "pre_order" ? (
                <Badge variant="info">
                  Pre-order: delivery date will be confirmed
                </Badge>
              ) : inStock ? (
                <Badge variant="success">
                  <Check className="w-3 h-3 mr-1" /> In Stock
                </Badge>
              ) : (
                <Badge variant="warning">Out of Stock</Badge>
              )}
              {inStock &&
                product.availability === "in_stock" &&
                product.stock <= 5 && (
                  <Badge variant="danger">
                    Only {product.stock} left
                  </Badge>
                )}
              {product.sku && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-600">
                  SKU: {product.sku}
                </span>
              )}
            </div>

            {/* Description */}
            <p className="leading-relaxed text-slate-600">
              {product.description}
            </p>

            {/* Quantity & Add to Cart */}
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="flex items-center gap-4">
                <span className="font-semibold text-slate-900" id="quantity-label">Quantity:</span>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white shadow-xs" role="group" aria-labelledby="quantity-label">
                  <button
                    aria-label="Reduce quantity"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="flex h-12 w-12 items-center justify-center text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="min-w-[48px] px-4 text-center font-bold tabular-nums" aria-live="polite">
                    {quantity}
                  </span>
                  <button
                    aria-label="Increase quantity"
                    onClick={() =>
                      setQuantity(
                        Math.min(
                          product.availability === "pre_order"
                            ? 100
                            : Math.min(100, product.stock),
                          quantity + 1,
                        ),
                      )
                    }
                    className="flex h-12 w-12 items-center justify-center text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {product.stock > 0 && (
                  <span className="text-sm font-medium text-slate-600">
                    {product.stock} available
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  className="flex-1"
                  onClick={handleAddToCart}
                  disabled={!inStock}
                >
                  <ShoppingCart className="w-5 h-5 mr-2" />
                  Add to Cart
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  className="flex-1"
                  onClick={handleBuyNow}
                  disabled={!inStock}
                >
                  Buy Now
                </Button>
                <Button
                  aria-label="Copy product link"
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    toast.success("Link copied!");
                  }}
                >
                  <Share2 className="w-5 h-5" />
                </Button>
              </div>
            </div>

            {/* Features */}
            {product.features?.length > 0 && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="mb-3 font-bold text-slate-900">
                  Key Features
                </h3>
                <ul className="space-y-2">
                  {product.features.map((feature, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-slate-600"
                    >
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Specs */}
            {product.specifications &&
              Object.keys(product.specifications).length > 0 && (
                <div className="border-t border-slate-100 pt-5">
                  <h3 className="mb-3 font-bold text-slate-900">
                    Specifications
                  </h3>
                  <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-2">
                    {Object.entries(product.specifications).map(
                      ([key, value]) => (
                        <div key={key} className="bg-slate-50 px-4 py-3">
                          <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">{key}</dt>
                          <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                            {value}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                </div>
              )}

            {/* Ordering facts — truthful, no invented guarantees. */}
            <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
              <h3 className="mb-4 font-bold text-slate-900">Before you order</h3>
              <ul className="grid gap-4 text-sm text-slate-700 sm:grid-cols-2">
                <li className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>
                    Delivery is confirmed by size, quantity and location —
                    no delivery payment is taken until you agree to the fee.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>
                    Not sure it fits?{" "}
                    <Link href="/phone-screen-compatibility" className="font-semibold text-blue-700 underline-offset-2 hover:underline">
                      Check compatibility
                    </Link>{" "}
                    or ask us before you pay.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Shield className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>
                    {product.warranty ||
                      "Ask us about the grade and warranty of this item before ordering."}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>
                    Returns follow our{" "}
                    <Link href="/return-policy" className="font-semibold text-blue-700 underline-offset-2 hover:underline">
                      return policy
                    </Link>{" "}
                    — please confirm fit before fitting a screen.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts && relatedProducts.length > 0 && (
          <div className="mt-16 border-t border-slate-100 pt-12">
            <p className="eyebrow mb-3">Keep browsing</p>
            <h2 className="mb-8 text-2xl font-bold tracking-tight text-slate-900">
              Related Products
            </h2>
            <div
              className={
                relatedProducts.length <= 2
                  ? "grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6"
                  : "grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4"
              }
            >
              {relatedProducts.map((rp) => (
                <ProductCard
                  key={rp.id}
                  product={rp}
                  onAddToCart={(item) => {
                    addItem(item);
                    toast.success(`${item.name} added to cart`);
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sticky mobile buy bar (old-design styling) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 pt-3 shadow-lift backdrop-blur pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">
              {product.name}
            </p>
            <p className="text-base font-bold tabular-nums text-slate-900">
              {formatPrice(product.price)}
            </p>
          </div>
          <Button
            variant="primary"
            className="ml-auto flex-shrink-0"
            onClick={handleAddToCart}
            disabled={!inStock}
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            {inStock ? "Add to Cart" : "Out of Stock"}
          </Button>
        </div>
      </div>
      <div className="h-24 lg:hidden" aria-hidden="true" />
    </div>
  );
}
