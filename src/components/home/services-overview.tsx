"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { getServiceIcon } from "@/lib/utils/icon-mapper";
import type { Service } from "@/types";
import { FALLBACK_SERVICES } from "@/lib/site/fallback-content";
import { copyKey, dedupeBy } from "@/lib/site/seo";

export function ServicesOverview({
  title,
  subtitle,
}: { title?: string; subtitle?: string } = {}) {
  const supabase = createClient();

  const { data: services, isLoading } = useQuery({
    queryKey: ["home-services"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("services")
        .select("*")
        .eq("is_active", true)
        .order("order_index", { ascending: true })
        .limit(12);
      if (queryError1) throw queryError1;
      return (data || []) as Service[];
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="section-padding bg-gradient-to-b from-slate-50 to-white">
      <div className="container-custom">
        <div className="mb-12 text-center">
          <p className="eyebrow eyebrow-center mb-3">What we do</p>
          <h2 className="section-title">{title || "Our Services"}</h2>
          <p className="section-subtitle mx-auto">
            {subtitle || "Parts, tools and compatibility guidance."}
          </p>
        </div>

        {isLoading ? (
          <div className="grid min-h-[240px] gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton min-h-[180px]" />
            ))}
            <span className="sr-only">Loading services…</span>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {dedupeBy(
              services?.length ? services : FALLBACK_SERVICES,
              (service) => copyKey(service.title),
            ).map((service) => {
              const Icon = getServiceIcon(service.icon);
              return (
                <div
                  key={service.id}
                  className="card card-hover flex items-start gap-5 p-6"
                >
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ring-blue-100 ${service.color || "bg-blue-50 text-blue-700"}`}
                  >
                    <Icon className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="mb-2 font-bold text-slate-900">
                      {service.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {service.description}
                    </p>
                    {service.features?.length > 0 && (
                      <ul className="mt-4 space-y-2">
                        {service.features.slice(0, 3).map((feature) => (
                          <li
                            key={feature}
                            className="flex items-start gap-2 text-sm text-slate-600"
                          >
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                              aria-hidden="true"
                            />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="text-center mt-12">
          <Link
            href="/services"
            className="btn-primary inline-flex items-center gap-2"
          >
            View All Services
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
