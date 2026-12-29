"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { getServiceIcon } from "@/lib/utils/icon-mapper";
import { Spinner } from "@/components/ui/spinner";
import type { Service } from "@/types";
import { FALLBACK_SERVICES } from "@/lib/site/fallback-content";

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
        .order("order_index", { ascending: true });
      if (queryError1) throw queryError1;
      return (data || []) as Service[];
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="section-padding">
      <div className="container-custom">
        <div className="text-center mb-12"><p className="eyebrow mb-3 justify-center">More than a shop</p>
          <h2 className="section-title">{title || "Our Services"}</h2>
          <p className="section-subtitle mx-auto">
            {subtitle || "Parts, tools and compatibility guidance."}
          </p>
        </div>

        {isLoading ? (
          <div className="py-20">
            <Spinner />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {(services?.length ? services : FALLBACK_SERVICES).map((service) => {
              const Icon = getServiceIcon(service.icon);
              return (
                <div
                  key={service.id}
                  className="card p-7 card-hover flex items-start gap-5"
                >
                  <div
                    className={`w-14 h-14 rounded-2xl ${service.color} flex items-center justify-center flex-shrink-0`}
                  >
                    <Icon className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink-950 mb-2">
                      {service.title}
                    </h3>
                    <p className="text-ink-500 text-sm leading-relaxed">
                      {service.description}
                    </p>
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
