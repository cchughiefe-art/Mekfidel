"use client";

import { ArrowRight, CheckCircle } from "lucide-react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { getServiceIcon } from "@/lib/utils/icon-mapper";
import { Button } from "@/components/ui/button";
import type { Service } from "@/types";
import { FALLBACK_SERVICES } from "@/lib/site/fallback-content";
import { copyKey, dedupeBy } from "@/lib/site/seo";

export default function ServicesPage() {
  const supabase = createClient();

  const { data: services, isLoading } = useQuery({
    queryKey: ["services-page"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("services")
        .select("*")
        .eq("is_active", true)
        .order("order_index", { ascending: true })
        .limit(50);
      if (queryError1) throw queryError1;
      return (data || []) as Service[];
    },
  });

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="gradient-hero py-16 md:py-24">
        <div className="container-custom text-center">
          <p className="eyebrow eyebrow-center eyebrow-light mb-4">What we do</p>
          <h1 className="mb-5 text-display-sm font-bold text-white sm:text-5xl lg:text-display">
            Our Services
          </h1>
          <p className="mx-auto max-w-2xl text-lead text-blue-50">
            Help choosing repair tools, replacement screens and spare parts.
          </p>
        </div>
      </section>

      {/* Services */}
      <section className="section-padding">
        <div className="container-custom">
          {isLoading ? (
            <div className="grid min-h-[480px] gap-8" aria-busy="true">
              <div className="skeleton min-h-[240px]" />
              <div className="skeleton min-h-[240px]" />
              <span className="sr-only">Loading services…</span>
            </div>
          ) : (
            <div className="grid gap-8">
              {dedupeBy(
                services?.length ? services : FALLBACK_SERVICES,
                (service) => copyKey(service.title),
              ).map((service) => {
                const Icon = getServiceIcon(service.icon);
                return (
                  <div
                    key={service.id}
                    className="card card-hover grid gap-8 p-7 sm:p-10 md:grid-cols-3"
                  >
                    <div className="space-y-4">
                      <div
                        className={`flex h-16 w-16 items-center justify-center rounded-2xl ring-1 ring-inset ring-blue-100 ${service.color || "bg-blue-50 text-blue-700"}`}
                      >
                        <Icon className="w-8 h-8" />
                      </div>
                      <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                        {service.title}
                      </h2>
                      <p className="leading-relaxed text-slate-600">
                        {service.description}
                      </p>
                    </div>
                    <div className="md:col-span-2">
                      {service.features?.length > 0 && (
                        <>
                          <h3 className="mb-4 font-bold text-slate-900">
                            What We Offer:
                          </h3>
                          <div className="grid sm:grid-cols-2 gap-3">
                            {service.features.map((feature, fIdx) => (
                              <div
                                key={fIdx}
                                className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-700 ring-1 ring-inset ring-slate-100"
                              >
                                <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                                <span>{feature}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                      <div className="mt-6">
                        <Link href="/contact">
                          <Button variant="primary">
                            Request This Service
                            <ArrowRight className="w-4 h-4 ml-2" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Process */}
      <section className="section-padding bg-slate-50">
        <div className="container-custom">
          <div className="mb-12 text-center">
            <p className="eyebrow eyebrow-center mb-3">Process</p>
            <h2 className="section-title">How It Works</h2>
            <p className="section-subtitle mx-auto">
              Simple steps to get started with our services.
            </p>
          </div>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Contact Us",
                desc: "Reach out via phone, WhatsApp, email, or visit our store.",
              },
              {
                step: "02",
                title: "Get a Quote",
                desc: "We provide transparent pricing with no hidden fees.",
              },
              {
                step: "03",
                title: "Confirm your order",
                desc: "Confirm the part, availability, delivery charge and payment arrangements with our team.",
              },
              {
                step: "04",
                title: "Collection or delivery",
                desc: "Collect your order or arrange delivery. Ask about the warranty for your specific item.",
              },
            ].map((item, idx) => (
              <li key={idx} className="card relative overflow-hidden p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-xl font-bold tabular-nums text-white shadow-cta">
                  {item.step}
                </div>
                <h3 className="mb-2 text-lg font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="gradient-hero py-16 text-center md:py-20">
        <div className="container-custom">
          <h2 className="mb-5 text-3xl font-bold tracking-tight text-white md:text-5xl">
            Need a Service Not Listed?
          </h2>
          <p className="mx-auto mb-10 max-w-2xl text-lead text-blue-50">
            Contact us and we will find a solution for you.
          </p>
          <Link
            href="/contact"
            className="btn-primary bg-white px-8 text-blue-800 shadow-lift hover:bg-blue-50 hover:text-blue-900"
          >
            Contact Us Today
          </Link>
        </div>
      </section>
    </div>
  );
}
