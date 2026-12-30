"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/format";
import { Check, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { PlaceholderImage } from "./placeholder-image";
import { Badge } from "./badge";
import { Button } from "./button";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  className?: string;
}

export function ProductCard({
  product,
  onAddToCart,
  className,
}: ProductCardProps) {
  const imageUrl = product.images?.[0];
  const inStock =
    product.availability === "pre_order" ||
    (product.availability === "in_stock" && product.stock > 0);
  const onSale =
    Number(product.compare_price) > 0 &&
    Number(product.compare_price) > product.price;

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card",
        "transition duration-300 ease-out hover:-translate-y-1 hover:border-blue-200 hover:shadow-card-hover",
        "focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-600/10",
        className,
      )}
    >
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-square overflow-hidden bg-slate-50"
        aria-label={product.name}
      >
        {imageUrl ? (
          <OptimizedImage
            src={imageUrl}
            alt={product.name}
            width={600}
            height={600}
            sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 300px"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            loading="lazy"
          />
        ) : (
          <PlaceholderImage text={product.name} />
        )}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {onSale && <Badge variant="danger">Sale</Badge>}
          {product.is_featured && <Badge variant="info">Featured</Badge>}
        </div>
        {product.availability === "pre_order" && (
          <Badge variant="info" className="absolute bottom-3 left-3 bg-white/95">
            Pre-order
          </Badge>
        )}
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-navy-950/45">
            <Badge variant="warning" className="bg-white px-4 py-1.5 text-sm">
              Out of Stock
            </Badge>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        <p className="flex min-h-[1rem] items-center gap-2 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
          {product.brand?.name || product.category?.name || "Mekfidel"}
          {product.brand && product.category && (
            <span className="font-semibold normal-case tracking-normal text-slate-500">
              · {product.category.name}
            </span>
          )}
        </p>

        <Link href={`/products/${product.slug}`} className="block">
          <h3 className="line-clamp-2 min-h-[2.75rem] font-semibold leading-snug text-slate-900 transition-colors group-hover:text-blue-700">
            {product.name}
          </h3>
        </Link>

        <p
          className={cn(
            "flex items-center gap-1.5 text-xs font-semibold",
            inStock ? "text-green-700" : "text-slate-500",
          )}
        >
          {product.availability === "pre_order" ? (
            "Available to pre-order"
          ) : inStock ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> In stock
              {product.stock <= 5 ? ` · only ${product.stock} left` : ""}
            </>
          ) : (
            "Currently out of stock"
          )}
        </p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="min-w-0">
            <span className="block text-lg font-bold tabular-nums tracking-tight text-slate-900 sm:text-xl">
              {formatPrice(product.price)}
            </span>
            {onSale && (
              <span className="block text-sm tabular-nums text-slate-500 line-through">
                {formatPrice(Number(product.compare_price))}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant={inStock ? "primary" : "ghost"}
            disabled={!inStock}
            onClick={(e) => {
              e.preventDefault();
              onAddToCart?.(product);
            }}
            aria-label={`Add ${product.name} to cart`}
            className="shrink-0"
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Add</span>
          </Button>
        </div>
      </div>
    </article>
  );
}
