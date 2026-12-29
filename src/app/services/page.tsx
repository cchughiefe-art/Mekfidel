"use client";

import { ArrowRight, CheckCircle } from "lucide-react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { getServiceIcon } from "@/lib/utils/icon-mapper";
import { Spinner } from "@/components/ui/spinner";
import type { Service } from "@/types";
import { FALLBACK_SERVICES } from "@/lib/site/fallback-content";

export default function ServicesPage() {
  const supabase = createClient();

  const { data: services, isLoading } = useQuery({
    queryKey: ["services-page"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("services")
        .select("*")
        .eq("is_active", true)
        .order("order_index", { ascending: true });
      if (queryError1) throw queryError1;
      return (data || []) as Service[];
    },
  });

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-accent-500/10 blur-3xl"
        />
        <div className="container-custom relative py-16 md:py-24">
          <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
            <span aria-hidden="true" className="h-px w-10 bg-accent-400" />
            What we do
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-bold tracking-tight md:text-6xl">
            Our Services
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
            Help choosing repair tools, replacement screens and spare parts.
          </p>
        </div>
      </section>

      {/* Services */}
      <section className="bg-primary-50/40 py-14 md:py-20">
        <div className="container-custom">
          {isLoading ? (
            <div className="flex flex-col items-center gap-4 py-20">
              <Spinner />
              <p className="text-sm font-medium text-slate-500">
                Loading services…
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:gap-8">
              {(services?.length ? services : FALLBACK_SERVICES).map((service) => {
                const Icon = getServiceIcon(service.icon);
                return (
                  <article
                    key={service.id}
                    className="grid gap-8 rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary-200 hover:shadow-xl hover:shadow-primary-900/5 md:grid-cols-3 md:p-12"
                  >
                    <div className="space-y-5">
                      <div
                        className={`flex h-16 w-16 items-center justify-center rounded-2xl ring-1 ring-black/5 ${service.color}`}
                      >
                        <Icon className="h-8 w-8" aria-hidden="true" />
                      </div>
                      <h2 className="font-display text-2xl font-bold tracking-tight text-ink-950">
                        {service.title}
                      </h2>
                      <p className="leading-relaxed text-slate-600">
                        {service.description}
                      </p>
                    </div>
                    <div className="md:col-span-2">
                      {service.features?.length > 0 && (
                        <>
                          <h3 className="mb-4 text-xs font-bold uppercase tracking-widest text-primary-600">
                            What We Offer
                          </h3>
                          <ul className="grid gap-3 sm:grid-cols-2">
                            {service.features.map((feature, fIdx) => (
                              <li
                                key={fIdx}
                                className="flex items-start gap-2.5 rounded-2xl border border-primary-100/80 bg-primary-50/60 px-4 py-3 text-slate-700"
                              >
                                <CheckCircle
                                  className="mt-0.5 h-5 w-5 shrink-0 text-primary-600"
                                  aria-hidden="true"
                                />
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                      <div className="mt-8">
                        <Link
                          href="/contact"
                          className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl bg-primary-600 px-7 py-3 font-semibold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40 active:bg-primary-800"
                        >
                          Request This Service
                          <ArrowRight className="h-5 w-5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Process */}
      <section className="relative overflow-hidden bg-ink-950 py-16 text-white md:py-24">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="container-custom relative">
          <div className="mb-14 max-w-2xl">
            <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
              <span aria-hidden="true" className="h-px w-10 bg-accent-400" />
              The process
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight md:text-5xl">
              How It Works
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-white/70">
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
            ].map((item) => (
              <li
                key={item.step}
                className="rounded-3xl border border-white/10 bg-white/5 p-7"
              >
                <p className="font-display text-4xl font-bold tracking-tight text-primary-300">
                  {item.step}
                  <span className="text-accent-400">.</span>
                </p>
                <h3 className="mt-5 font-display text-lg font-semibold tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">
                  {item.desc}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white py-16 md:py-24">
        <div className="container-custom">
          <div className="relative overflow-hidden rounded-3xl bg-primary-700 px-6 py-14 text-center text-white sm:px-12">
            <div
              aria-hidden="true"
              className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-primary-500/40 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-accent-500/20 blur-3xl"
            />
            <div className="relative">
              <h2 className="mx-auto max-w-2xl font-display text-3xl font-bold tracking-tight md:text-5xl">
                Need a Service Not Listed?
              </h2>
              <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-white/80">
                Contact us and we will find a solution for you.
              </p>
              <Link
                href="/contact"
                className="mt-9 inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl bg-accent-400 px-8 py-3.5 font-bold text-ink-950 transition hover:bg-accent-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/60"
              >
                Contact Us Today
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
