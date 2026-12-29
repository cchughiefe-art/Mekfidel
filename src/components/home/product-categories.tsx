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
import { Spinner } from "@/components/ui/spinner";
import type { Category } from "@/types";
import { FALLBACK_CATEGORIES } from "@/lib/site/fallback-content";

const colorOptions = [
  "bg-primary-600 text-white",
  "bg-ink-950 text-accent-400",
  "bg-accent-400 text-ink-950",
  "bg-primary-100 text-primary-800",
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
        .order("order", { ascending: true });
      if (queryError1) throw queryError1;
      return (data || []) as Category[];
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="section-padding">
      <div className="container-custom">
        <div className="mb-12">
          <p className="eyebrow mb-3">Browse the shelves</p>
          <h2 className="section-title">{title || "Shop by Category"}</h2>
          <p className="section-subtitle">
            {subtitle ||
              "Find repair tools, replacement screens and spare parts by category."}
          </p>
        </div>

        {isLoading ? (
          <div className="py-20">
            <Spinner />
          </div>
        ) : (
          /* Static categories when the CMS is unavailable or empty. */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {(categories?.length ? categories : FALLBACK_CATEGORIES).map((cat, index) => {
              const colorClass = colorOptions[index % colorOptions.length];
              const Icon = iconOptions[index % iconOptions.length];
              return (
                <Link
                  key={cat.id}
                  href={cat.slug ? `/products?category=${cat.slug}` : "/products"}
                  className="card p-6 sm:p-7 text-left card-hover group relative overflow-hidden"
                >
                  <div
                    className={`w-14 h-14 rounded-2xl ${colorClass} flex items-center justify-center mb-5 shadow-soft group-hover:scale-110 group-hover:-rotate-3 transition-transform`}
                  >
                    {cat.image ? (
                      <OptimizedImage
                        src={cat.image}
                        alt={cat.name}
                        className="w-8 h-8 object-contain"
                      />
                    ) : (
                      <Icon className="w-8 h-8" />
                    )}
                  </div>
                  <h3 className="font-display font-bold text-ink-950">
                    {cat.name}
                  </h3>
                  <p className="text-sm text-ink-500 mt-1.5 leading-relaxed">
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
