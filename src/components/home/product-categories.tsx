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
  "bg-blue-50 text-blue-600",
  "bg-green-50 text-green-600",
  "bg-purple-50 text-purple-600",
  "bg-orange-50 text-orange-600",
  "bg-red-50 text-red-600",
  "bg-indigo-50 text-indigo-600",
  "bg-yellow-50 text-yellow-600",
  "bg-teal-50 text-teal-600",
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
        <div className="text-center mb-16">
          <h2 className="section-title">{title || "Shop by Category"}</h2>
          <p className="section-subtitle mx-auto">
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
                  className="card p-6 text-center card-hover group"
                >
                  <div
                    className={`w-16 h-16 rounded-2xl ${colorClass} flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform`}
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
                  <h3 className="font-semibold text-gray-900 text-sm">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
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
