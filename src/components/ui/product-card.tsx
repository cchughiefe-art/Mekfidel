"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/format";
import { MessageCircle, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { PlaceholderImage } from "./placeholder-image";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  className?: string;
  /** Prefilled WhatsApp order link, when a real number is configured. */
  whatsappHref?: string | null;
}

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2";

export function ProductCard({
  product,
  onAddToCart,
  className,
  whatsappHref,
}: ProductCardProps) {
  const imageUrl = product.images?.[0];
  const inStock =
    product.availability === "pre_order" ||
    (product.availability === "in_stock" && product.stock > 0);
  const onSale =
    Number(product.compare_price) > 0 &&
    Number(product.compare_price) > product.price;
  const discount = onSale
    ? Math.round((1 - product.price / Number(product.compare_price)) * 100)
    : 0;

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-3xl bg-white",
        "shadow-[0_1px_2px_rgba(11,31,28,0.06),0_12px_32px_-16px_rgba(11,31,28,0.18)] ring-1 ring-ink-950/5",
        "transition duration-300 hover:-translate-y-1 hover:shadow-[0_2px_4px_rgba(11,31,28,0.06),0_24px_44px_-18px_rgba(11,31,28,0.28)]",
        className,
      )}
    >
      <Link
        href={`/products/${product.slug}`}
        aria-label={`View ${product.name}`}
        className={cn(
          "relative block aspect-square overflow-hidden bg-primary-50/60",
          focusRing,
        )}
      >
        {imageUrl ? (
          <OptimizedImage
            src={imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <PlaceholderImage text={product.name} />
        )}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {onSale && (
            <span className="rounded-full bg-accent-400 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-ink-950 shadow-sm">
              Sale{discount > 0 ? ` −${discount}%` : ""}
            </span>
          )}
          {product.is_featured && (
            <span className="rounded-full bg-ink-950 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-sm">
              Featured
            </span>
          )}
        </div>
        {product.availability === "pre_order" && (
          <span className="absolute bottom-3 left-3 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-accent-800 ring-1 ring-accent-200">
            Pre-order
          </span>
        )}
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink-950/45 backdrop-blur-[1px]">
            <span className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-ink-950 shadow">
              Out of Stock
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-5">
        {(product.brand || product.category) && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold uppercase tracking-[0.14em]">
            {product.brand && (
              <span className="text-primary-700">{product.brand.name}</span>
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

        <Link
          href={`/products/${product.slug}`}
          className={cn("rounded-md", focusRing)}
        >
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-ink-950 transition-colors group-hover:text-primary-700 sm:min-h-[3rem] sm:text-base">
            {product.name}
          </h3>
        </Link>

        <p
          className={cn(
            "flex items-center gap-1.5 text-xs font-semibold",
            product.availability === "pre_order"
              ? "text-accent-700"
              : inStock
                ? "text-primary-700"
                : "text-stone-400",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              product.availability === "pre_order"
                ? "bg-accent-500"
                : inStock
                  ? "bg-primary-500"
                  : "bg-stone-300",
            )}
          />
          {product.availability === "pre_order"
            ? "Available to pre-order"
            : inStock
              ? product.stock <= 5
                ? `In stock — only ${product.stock} left`
                : "In stock"
              : "Out of stock"}
        </p>

        <div className="mt-auto pt-2">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-lg font-bold tracking-tight text-ink-950 sm:text-[1.35rem]">
              {formatPrice(product.price)}
            </span>
            {onSale && (
              <span className="text-sm text-stone-400 line-through">
                {formatPrice(Number(product.compare_price))}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-stretch gap-2">
            <button
              type="button"
              disabled={!inStock}
              onClick={(e) => {
                e.preventDefault();
                onAddToCart?.(product);
              }}
              aria-label={`Add ${product.name} to cart`}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-sm font-bold transition",
                focusRing,
                inStock
                  ? "bg-ink-950 text-white hover:bg-primary-700 active:bg-primary-800"
                  : "cursor-not-allowed bg-stone-100 text-stone-400",
              )}
            >
              <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
              Add
            </button>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Order ${product.name} on WhatsApp`}
                className={cn(
                  "inline-flex w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1FA855] text-white transition hover:bg-[#178A44] active:bg-[#147A3C]",
                  focusRing,
                )}
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
