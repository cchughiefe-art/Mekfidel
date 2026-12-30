"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import Link from "next/link";
import {
  Smartphone,
  Headphones,
  Monitor,
  Cpu,
  Battery,
  Tablet,
  Wrench,
  Package,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { dedupeBy } from "@/lib/site/seo";
import type { Category } from "@/types";
import { FALLBACK_CATEGORIES } from "@/lib/site/fallback-content";

// One brand family, not a rainbow: blue tiles with a red accent on
// every fourth card keeps the grid calm and enterprise-grade.
const colorOptions = [
  "bg-blue-50 text-blue-700 ring-blue-100 group-hover:bg-blue-600 group-hover:text-white",
  "bg-blue-50 text-blue-700 ring-blue-100 group-hover:bg-blue-600 group-hover:text-white",
  "bg-blue-50 text-blue-700 ring-blue-100 group-hover:bg-blue-600 group-hover:text-white",
  "bg-red-50 text-red-700 ring-red-100 group-hover:bg-red-600 group-hover:text-white",
];

const iconOptions = [
  Smartphone,
  Headphones,
  Monitor,
  Cpu,
  Battery,
  Tablet,
  Wrench,
  Package,
];

export function ProductCategories({
  title,
  subtitle,
}: { title?: string; subtitle?: string } = {}) {
  const supabase = createClient();

  const { data: categories, isLoading } = useQuery({
    queryKey: ["public-categories"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("order", { ascending: true })
        .limit(24);
      if (queryError1) throw queryError1;
      return (data || []) as Category[];
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="section-padding">
      <div className="container-custom">
        <div className="mb-12 text-center">
          <p className="eyebrow eyebrow-center mb-3">Catalogue</p>
          <h2 className="section-title">{title || "Shop by Category"}</h2>
          <p className="section-subtitle mx-auto">
            {subtitle ||
              "Find repair tools, replacement screens and spare parts by category."}
          </p>
        </div>

        {isLoading ? (
          <div className="grid min-h-[240px] grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton min-h-[180px]" />
            ))}
            <span className="sr-only">Loading categories…</span>
          </div>
        ) : (
          /* Static categories when the CMS is unavailable or empty. */
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {dedupeBy<Category | (typeof FALLBACK_CATEGORIES)[number]>(categories?.length ? categories : FALLBACK_CATEGORIES, (cat) => cat.slug || cat.name.toLowerCase()).map((cat, index) => {
              const colorClass = colorOptions[index % colorOptions.length];
              const Icon = iconOptions[index % iconOptions.length];
              return (
                <Link
                  key={cat.id}
                  href={cat.slug ? `/products?category=${cat.slug}` : "/products"}
                  className="card card-hover group flex flex-col items-center p-6 text-center focus-visible:ring-4 focus-visible:ring-blue-600/15"
                >
                  <div
                    className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ring-1 ring-inset transition duration-300 group-hover:-translate-y-0.5 ${colorClass}`}
                  >
                    {cat.image ? (
                      <OptimizedImage
                        src={cat.image}
                        alt={cat.name}
                        width={64}
                        height={64}
                        sizes="64px"
                        className="w-8 h-8 object-contain"
                      />
                    ) : (
                      <Icon className="w-8 h-8" />
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-800">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {cat.description || "View products"}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
