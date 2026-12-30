"use client";

import { useQuery } from "@tanstack/react-query";
import { Star, Quote } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Testimonial } from "@/types";

export function Testimonials({
  title,
  subtitle,
}: { title?: string; subtitle?: string } = {}) {
  const supabase = createClient();

  const { data: testimonials, isLoading } = useQuery({
    queryKey: ["public-testimonials"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("testimonials")
        .select("*")
        .eq("is_published", true)
        .order("sort_order", { ascending: true })
        .limit(12);
      if (queryError1) throw queryError1;
      return (data || []) as Testimonial[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const displayTestimonials = testimonials || [];
  // Only render when the CMS actually has published testimonials — never
  // invent reviews. OWNER: verify every testimonial in Admin →
  // Testimonials is a real customer quote before publishing it; seeded or
  // placeholder reviews must be removed/unpublished there.
  if (!isLoading && !displayTestimonials.length) return null;

  return (
    <section className="section-padding">
      <div className="container-custom">
        <div className="mb-12 text-center">
          <p className="eyebrow eyebrow-center mb-3">Customer reviews</p>
          <h2 className="section-title">{title || "What Our Customers Say"}</h2>
          <p className="section-subtitle mx-auto">
            {subtitle || "Reviews shared by our customers."}
          </p>
        </div>

        {isLoading ? (
          <div className="grid min-h-[240px] gap-8 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton min-h-[220px]" />
            ))}
            <span className="sr-only">Loading testimonials…</span>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {displayTestimonials.map((testimonial, index) => (
              <div
                key={testimonial.id}
                className="card card-hover relative overflow-hidden p-7 before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-gradient-to-r before:from-blue-600 before:to-red-600"
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <Quote className="absolute right-6 top-6 h-10 w-10 text-blue-100" aria-hidden="true" />
                <div className="flex gap-1 mb-4" role="img" aria-label={`Rated ${testimonial.rating || 5} out of 5`}>
                  {Array.from({ length: testimonial.rating || 5 }).map(
                    (_, i) => (
                      <Star
                        key={i}
                        className="h-5 w-5 fill-amber-400 text-amber-500"
                      />
                    ),
                  )}
                </div>
                <p className="relative z-10 mb-6 leading-relaxed text-slate-700">
                  &ldquo;{testimonial.content}&rdquo;
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-700 text-lg font-bold text-white" aria-hidden="true">
                    {testimonial.name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">
                      {testimonial.name}
                    </p>
                    {testimonial.role && (
                      <p className="text-sm text-slate-600">
                        {testimonial.role}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
