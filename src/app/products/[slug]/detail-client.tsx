"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/utils/format";
import { useCart } from "@/providers/cart-provider";
import { useSettings } from "@/hooks/use-supabase-query";
import { whatsappLink } from "@/lib/site/contact";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/error-state";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import {
  ShoppingCart,
  Minus,
  Plus,
  Check,
  Truck,
  ShieldCheck,
  RotateCcw,
  CreditCard,
  ChevronLeft,
  MessageCircle,
  Share2,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import type { Product } from "@/types";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2";

export default function ProductDetailPage({
  initialProduct,
}: {
  initialProduct: Product;
}) {
  const params = useParams();
  const supabase = createClient();
  const { addItem, openCart } = useCart();
  const { data: settings } = useSettings();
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
        await supabase.rpc("increment_product_views", { product_id: data.id });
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
      <div
        role="status"
        aria-label="Loading product"
        className="flex min-h-screen items-center justify-center bg-[#F6F7F4]"
      >
        <Spinner size="lg" />
      </div>
    );
  if (error)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F4] px-4">
        <ErrorState onRetry={refetch} />
      </div>
    );
  if (!product)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F4] px-4">
        <p className="font-display text-lg font-bold text-ink-950">
          Product not found
        </p>
      </div>
    );

  const inStock =
    product.availability === "pre_order" ||
    (product.availability === "in_stock" && product.stock > 0);
  const images = product.images?.length ? product.images : [];
  const onSale =
    Number(product.compare_price) > 0 &&
    Number(product.compare_price) > product.price;
  const discount = onSale
    ? Math.round((1 - product.price / Number(product.compare_price)) * 100)
    : 0;
  const whatsappHref = whatsappLink(
    settings?.whatsapp,
    `Hello Mekfidel, I want to order ${quantity} x ${product.name} (${formatPrice(product.price)} each)${product.sku ? `, SKU: ${product.sku}` : ""}. Please confirm availability, delivery and payment.`,
  );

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
    <div className="min-h-screen bg-[#F6F7F4]">
      {/* Breadcrumb */}
      <div className="border-b border-ink-950/5 bg-white/70">
        <div className="container-custom py-3.5">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-sm text-stone-500"
          >
            <Link
              href="/"
              className={`rounded-md transition-colors hover:text-primary-700 ${focusRing}`}
            >
              Home
            </Link>
            <ChevronLeft
              className="h-3.5 w-3.5 shrink-0 rotate-180 text-stone-300"
              aria-hidden="true"
            />
            <Link
              href="/products"
              className={`rounded-md transition-colors hover:text-primary-700 ${focusRing}`}
            >
              Products
            </Link>
            {product.category && (
              <>
                <ChevronLeft
                  className="h-3.5 w-3.5 shrink-0 rotate-180 text-stone-300"
                  aria-hidden="true"
                />
                <Link
                  href={`/products?category=${product.category.id}`}
                  className={`rounded-md transition-colors hover:text-primary-700 ${focusRing}`}
                >
                  {product.category.name}
                </Link>
              </>
            )}
            <ChevronLeft
              className="h-3.5 w-3.5 shrink-0 rotate-180 text-stone-300"
              aria-hidden="true"
            />
            <span
              aria-current="page"
              className="max-w-[45vw] truncate font-semibold text-ink-950"
            >
              {product.name}
            </span>
          </nav>
        </div>
      </div>

      <div className="container-custom py-6 sm:py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
          {/* Image Gallery */}
          <div className="space-y-3.5">
            <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-white shadow-sm ring-1 ring-ink-950/5">
              {images[selectedImage] ? (
                <OptimizedImage
                  src={images[selectedImage]}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <PlaceholderImage text={product.name} />
              )}
              <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
                {onSale && (
                  <span className="rounded-full bg-accent-400 px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink-950 shadow-sm">
                    Save {discount}%
                  </span>
                )}
                {product.is_featured && (
                  <span className="rounded-full bg-ink-950 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
                    Featured
                  </span>
                )}
              </div>
              {!inStock && (
                <span className="absolute bottom-4 left-4 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-ink-950 shadow">
                  Out of Stock
                </span>
              )}
            </div>
            {images.length > 1 && (
              <div
                className="flex gap-3 overflow-x-auto pb-1"
                role="group"
                aria-label="Product images"
              >
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    aria-label={`View image ${idx + 1} of ${images.length}`}
                    aria-pressed={selectedImage === idx}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-white ring-2 ring-offset-2 ring-offset-[#F6F7F4] transition ${focusRing} ${
                      selectedImage === idx
                        ? "ring-primary-600"
                        : "ring-transparent hover:ring-stone-300"
                    }`}
                  >
                    <OptimizedImage
                      src={img}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            <div>
              {(product.brand || product.category) && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold uppercase tracking-[0.18em]">
                  {product.brand && (
                    <span className="text-primary-700">
                      {product.brand.name}
                    </span>
                  )}
                  {product.brand && product.category && (
                    <span aria-hidden="true" className="text-stone-300">
                      /
                    </span>
                  )}
                  {product.category && (
                    <span className="font-semibold normal-case tracking-normal text-stone-400">
                      {product.category.name}
                    </span>
                  )}
                </p>
              )}
              <h1 className="mt-2.5 font-display text-3xl font-bold leading-tight tracking-tight text-ink-950 sm:text-4xl lg:text-[2.75rem]">
                {product.name}
              </h1>
            </div>

            {/* Price */}
            <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
              <span className="font-display text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
                {formatPrice(product.price)}
              </span>
              {onSale && (
                <>
                  <span className="pb-1 text-xl text-stone-400 line-through">
                    {formatPrice(Number(product.compare_price))}
                  </span>
                  <span className="mb-1.5 rounded-full bg-accent-400 px-2.5 py-1 text-xs font-bold text-ink-950">
                    −{discount}%
                  </span>
                </>
              )}
            </div>

            {/* Availability */}
            <div className="flex flex-wrap items-center gap-2">
              {product.availability === "pre_order" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-100 px-3.5 py-1.5 text-sm font-bold text-accent-800 ring-1 ring-accent-200">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-accent-500"
                  />
                  Pre-order: delivery date will be confirmed
                </span>
              ) : inStock ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3.5 py-1.5 text-sm font-bold text-primary-700 ring-1 ring-primary-200">
                  <Check className="h-4 w-4" aria-hidden="true" /> In Stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3.5 py-1.5 text-sm font-bold text-stone-500 ring-1 ring-stone-200">
                  Out of Stock
                </span>
              )}
              {product.sku && (
                <span className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-stone-500 ring-1 ring-stone-200">
                  SKU:{" "}
                  <span className="font-bold text-ink-950">{product.sku}</span>
                </span>
              )}
            </div>

            {/* Description */}
            {product.description && (
              <p className="leading-relaxed text-stone-600">
                {product.description}
              </p>
            )}

            {/* Quantity & Add to Cart */}
            <div className="space-y-4 rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-ink-950/5 sm:p-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span
                  id="quantity-label"
                  className="font-display font-bold text-ink-950"
                >
                  Quantity
                </span>
                <div
                  role="group"
                  aria-labelledby="quantity-label"
                  className="flex items-center overflow-hidden rounded-full ring-1 ring-stone-200"
                >
                  <button
                    type="button"
                    aria-label="Reduce quantity"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className={`p-3 text-ink-800 transition hover:bg-primary-50 disabled:opacity-40 ${focusRing}`}
                    disabled={quantity <= 1}
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span
                    aria-live="polite"
                    className="min-w-[52px] text-center font-display text-lg font-bold text-ink-950"
                  >
                    {quantity}
                  </span>
                  <button
                    type="button"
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
                    className={`p-3 text-ink-800 transition hover:bg-primary-50 ${focusRing}`}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {product.stock > 0 && (
                  <span
                    className={`text-sm font-semibold ${
                      product.availability !== "pre_order" &&
                      product.stock <= 5
                        ? "text-accent-700"
                        : "text-stone-400"
                    }`}
                  >
                    {product.stock} available
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!inStock}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-ink-950 px-6 py-4 text-base font-bold text-white transition enabled:hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400 ${focusRing}`}
                >
                  <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                  Add to Cart
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={!inStock}
                  className={`inline-flex flex-1 items-center justify-center rounded-2xl bg-primary-600 px-6 py-4 text-base font-bold text-white shadow-sm transition enabled:hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400 disabled:shadow-none ${focusRing}`}
                >
                  Buy Now
                </button>
                <button
                  type="button"
                  aria-label="Copy product link"
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    toast.success("Link copied!");
                  }}
                  className={`inline-flex items-center justify-center rounded-2xl bg-white px-4 py-4 text-ink-800 ring-1 ring-stone-200 transition hover:text-primary-700 hover:ring-primary-500 ${focusRing}`}
                >
                  <Share2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Order ${product.name} on WhatsApp`}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1FA855] px-6 py-4 text-base font-bold text-white shadow-sm transition hover:bg-[#178A44] active:bg-[#147A3C] ${focusRing}`}
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Order on WhatsApp
                </a>
              )}
              <p className="text-center text-xs leading-relaxed text-stone-400">
                No payment yet — we confirm availability, delivery fee and
                payment with you first.
              </p>
            </div>

            {/* Delivery, payment & returns */}
            <section
              aria-labelledby="delivery-payment-heading"
              className="rounded-[2rem] bg-ink-950 p-5 text-white shadow-sm sm:p-6"
            >
              <h2
                id="delivery-payment-heading"
                className="font-display text-lg font-bold tracking-tight"
              >
                Delivery, payment &amp; returns
              </h2>
              <ul className="mt-4 space-y-4">
                <li className="flex gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-accent-400">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-bold">Delivery</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-white/70">
                      The delivery fee depends on the size and quantity of
                      your order and your destination. We confirm the exact
                      fee with you before dispatch.
                    </span>
                  </span>
                </li>
                <li className="flex gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-accent-400">
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-bold">Payment</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-white/70">
                      Bank transfer, cash on delivery, or pay after we
                      confirm your order. Please don&rsquo;t transfer money
                      until we&rsquo;ve confirmed availability.
                    </span>
                  </span>
                </li>
                <li className="flex gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-accent-400">
                    <RotateCcw className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-bold">Returns</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-white/70">
                      Check your item when it arrives and talk to us straight
                      away if anything is wrong — we&rsquo;ll confirm the
                      return steps with you.
                    </span>
                  </span>
                </li>
                {product.warranty && (
                  <li className="flex gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-accent-400">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block font-bold">Warranty</span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-white/70">
                        {product.warranty}
                      </span>
                    </span>
                  </li>
                )}
              </ul>
            </section>

            {/* Features */}
            {product.features?.length > 0 && (
              <section aria-labelledby="key-features-heading">
                <h2
                  id="key-features-heading"
                  className="font-display text-xl font-bold tracking-tight text-ink-950"
                >
                  Key Features
                </h2>
                <ul className="mt-3.5 space-y-2.5">
                  {product.features.map((feature, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 leading-relaxed text-stone-600"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700 ring-1 ring-primary-100">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Specs */}
            {product.specifications &&
              Object.keys(product.specifications).length > 0 && (
                <section aria-labelledby="specifications-heading">
                  <h2
                    id="specifications-heading"
                    className="font-display text-xl font-bold tracking-tight text-ink-950"
                  >
                    Specifications
                  </h2>
                  <dl className="mt-3.5 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
                    {Object.entries(product.specifications).map(
                      ([key, value]) => (
                        <div
                          key={key}
                          className="rounded-2xl bg-white p-4 ring-1 ring-ink-950/5"
                        >
                          <dt className="text-xs font-bold uppercase tracking-[0.12em] text-stone-400">
                            {key}
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-ink-950">
                            {value}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                </section>
              )}
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts && relatedProducts.length > 0 && (
          <section
            aria-labelledby="related-products-heading"
            className="mt-16 sm:mt-20"
          >
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary-700">
              Keep browsing
            </p>
            <h2
              id="related-products-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-950"
            >
              Related Products
            </h2>
            <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-4">
              {relatedProducts.map((rp) => {
                const rpInStock =
                  rp.availability === "pre_order" ||
                  (rp.availability === "in_stock" && rp.stock > 0);
                return (
                  <Link
                    key={rp.id}
                    href={`/products/${rp.slug}`}
                    aria-label={`View ${rp.name}`}
                    className={`group overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ink-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-lg ${focusRing}`}
                  >
                    <div className="relative aspect-square overflow-hidden bg-primary-50/60">
                      {rp.images?.[0] ? (
                        <OptimizedImage
                          src={rp.images[0]}
                          alt={rp.name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <PlaceholderImage />
                      )}
                      {!rpInStock && (
                        <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-950 shadow">
                          Out of Stock
                        </span>
                      )}
                      {rp.availability === "pre_order" && (
                        <span className="absolute bottom-3 left-3 rounded-full bg-accent-100 px-3 py-1 text-xs font-bold text-accent-800 ring-1 ring-accent-200">
                          Pre-order
                        </span>
                      )}
                    </div>
                    <div className="p-3.5 sm:p-5">
                      <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-ink-950 transition-colors group-hover:text-primary-700 sm:text-base">
                        {rp.name}
                      </h3>
                      <p className="mt-2 font-display text-lg font-bold tracking-tight text-ink-950">
                        {formatPrice(rp.price)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
