"use client";
import { searchTerm } from "@/lib/utils/safe-content";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useSettings } from "@/hooks/use-supabase-query";
import { whatsappLink } from "@/lib/site/contact";
import {
  ArrowRight,
  CheckCircle,
  MessageCircle,
  Search,
  Smartphone,
} from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";

export default function PhoneScreenCompatibilityPage() {
  const supabase = createClient();
  const { data: settings } = useSettings();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const { data: brands } = useQuery({
    queryKey: ["compatibility-brands"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("screen_compatibility")
        .select("brand")
        .eq("is_active", true)
        .order("brand");
      if (queryError1) throw queryError1;

      // Deduplicate brands
      const uniqueBrands = [...new Set((data || []).map((d) => d.brand))];
      return uniqueBrands as string[];
    },
  });

  const {
    data: results,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["compatibility-search", searchQuery, selectedBrand],
    queryFn: async () => {
      let query = supabase
        .from("screen_compatibility")
        .select("*")
        .eq("is_active", true);

      if (searchQuery) {
        query = query.or(
          `model.ilike.%${searchTerm(searchQuery)}%,series.ilike.%${searchTerm(searchQuery)}%,screen_code.ilike.%${searchTerm(searchQuery)}%,manufacturer_model.ilike.%${searchTerm(searchQuery)}%,brand.ilike.%${searchTerm(searchQuery)}%`,
        );
      }
      if (selectedBrand) {
        query = query.eq("brand", selectedBrand);
      }

      query = query.order("brand").order("model").limit(50);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: hasSearched || !!searchQuery || !!selectedBrand,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setHasSearched(true);
    if (!searchQuery && !selectedBrand) {
      setHasSearched(true);
      refetch();
    }
  };

  const whatsappConfirm = whatsappLink(
    settings?.whatsapp,
    searchQuery.trim()
      ? `Hello Mekfidel, please confirm the correct screen for my phone: ${searchQuery.trim()}${selectedBrand ? ` (${selectedBrand})` : ""}.`
      : "Hello Mekfidel, please help me confirm the correct screen for my phone model.",
  );
  const hasSearchedOrFiltered = hasSearched || !!searchQuery || !!selectedBrand;

  return (
    <div className="min-h-screen bg-primary-50/40">
      {/* Hero + search panel */}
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
          <div className="max-w-3xl">
            <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
              <span aria-hidden="true" className="h-px w-10 bg-accent-400" />
              Compatibility checker
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight md:text-6xl">
              Phone Screen Compatibility
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
              Check if a phone screen or part is compatible with your device
              model — before you order, and before you fit it.
            </p>
          </div>

          {/* Search */}
          <form
            onSubmit={handleSearch}
            className="mt-10 grid gap-3 rounded-3xl bg-white p-3 shadow-2xl sm:grid-cols-[1fr_auto] lg:grid-cols-[1fr_220px_auto]"
          >
            <div className="relative">
              <label htmlFor="compatibility-search" className="sr-only">
                Search by phone model, brand, or screen code
              </label>
              <Search
                className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="compatibility-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by phone model, brand, or screen code..."
                className="min-h-[3.5rem] w-full rounded-2xl border border-slate-200 bg-primary-50/50 py-4 pl-[3.25rem] pr-4 text-ink-950 placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary-500/20"
              />
            </div>
            <div>
              <label htmlFor="compatibility-brand" className="sr-only">
                Filter by brand
              </label>
              <select
                id="compatibility-brand"
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="min-h-[3.5rem] w-full rounded-2xl border border-slate-200 bg-primary-50/50 px-4 py-4 text-ink-950 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary-500/20 lg:w-[220px]"
              >
                <option value="">All Brands</option>
                {brands?.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[3.5rem] items-center justify-center gap-2 rounded-2xl bg-primary-600 px-8 py-4 font-bold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/50 active:bg-primary-800 sm:col-span-2 lg:col-span-1"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
              Search
            </button>
          </form>
          <p className="mt-4 text-sm text-white/60">
            Tip: the exact model name is usually in your phone&apos;s
            Settings&nbsp;&rarr;&nbsp;About phone, or printed on the old screen.
          </p>
        </div>
      </section>

      {/* Results */}
      <div className="container-custom py-12 md:py-16">
        {isLoading ? (
          <div className="flex flex-col items-center gap-4 py-20">
            <Spinner size="lg" />
            <p className="text-sm font-medium text-slate-500">
              Checking compatibility…
            </p>
          </div>
        ) : error ? (
          <CatalogueUnavailable title="Compatibility checker temporarily unavailable" message="Our compatibility database is having a technical issue. Send us your phone model and we will confirm the correct screen before you pay." onRetry={() => void refetch()} />
        ) : !results || results.length === 0 ? (
          <div className="mx-auto max-w-3xl rounded-3xl border border-dashed border-primary-200 bg-white px-6 py-14 text-center shadow-sm sm:px-12">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary-50">
              <Smartphone className="h-10 w-10 text-primary-600" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink-950 md:text-3xl">
              {hasSearchedOrFiltered
                ? "No compatibility data found"
                : "Search to check your screen"}
            </h2>
            <p className="mx-auto mt-3 max-w-xl leading-relaxed text-slate-600">
              {hasSearchedOrFiltered
                ? "We could not match that search in the checker yet. Try the exact model name, series or screen code — or send us your phone model and we will confirm the correct screen before you pay."
                : "Search for a phone model or brand to check screen compatibility. If your model is not listed, send it to us and we will confirm the correct screen before you pay."}
            </p>
            <ul className="mx-auto mt-7 flex max-w-xl flex-wrap justify-center gap-2 text-left">
              {[
                "Exact model name",
                "Model number from Settings → About phone",
                "Screen code from the old screen",
              ].map((tip) => (
                <li
                  key={tip}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary-100 bg-primary-50 px-3.5 py-1.5 text-sm font-medium text-primary-800"
                >
                  <CheckCircle className="h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
                  {tip}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              {whatsappConfirm && (
                <a
                  href={whatsappConfirm}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl bg-primary-600 px-7 py-3.5 font-bold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Confirm on WhatsApp
                </a>
              )}
              <Link
                href="/contact"
                className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl border-2 border-primary-600 px-7 py-3.5 font-semibold text-primary-700 transition hover:bg-primary-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
              >
                Contact the shop
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-6">
            <p aria-live="polite" className="text-sm font-medium text-slate-500">
              {results.length} result{results.length !== 1 ? "s" : ""} found
            </p>
            <div className="grid gap-4">
              {results.map((item) => (
                <article
                  key={item.id}
                  className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:border-primary-200 hover:shadow-md md:p-8"
                >
                  <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <dt className="mb-1.5 text-xs font-bold uppercase tracking-widest text-primary-600">
                        Brand
                      </dt>
                      <dd className="font-display text-lg font-semibold tracking-tight text-ink-950">
                        {item.brand}
                      </dd>
                    </div>
                    <div>
                      <dt className="mb-1.5 text-xs font-bold uppercase tracking-widest text-primary-600">
                        Model
                      </dt>
                      <dd className="font-display text-lg font-semibold tracking-tight text-ink-950">
                        {item.model}
                      </dd>
                    </div>
                    {item.series && (
                      <div>
                        <dt className="mb-1.5 text-xs font-bold uppercase tracking-widest text-slate-400">
                          Series
                        </dt>
                        <dd className="text-slate-700">{item.series}</dd>
                      </div>
                    )}
                    {item.screen_code && (
                      <div>
                        <dt className="mb-1.5 text-xs font-bold uppercase tracking-widest text-slate-400">
                          Screen Code
                        </dt>
                        <dd className="font-mono text-slate-700">
                          {item.screen_code}
                        </dd>
                      </div>
                    )}
                    {item.manufacturer_model && (
                      <div>
                        <dt className="mb-1.5 text-xs font-bold uppercase tracking-widest text-slate-400">
                          Manufacturer Model
                        </dt>
                        <dd className="font-mono text-slate-700">
                          {item.manufacturer_model}
                        </dd>
                      </div>
                    )}
                  </dl>
                  {item.compatible_with && item.compatible_with.length > 0 && (
                    <div className="mt-6 border-t border-dashed border-slate-200 pt-5">
                      <p className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-400">
                        Compatible With
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {item.compatible_with.map(
                          (comp: string, idx: number) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 rounded-full border border-primary-100 bg-primary-50 px-3.5 py-1.5 text-sm font-medium text-primary-800"
                            >
                              <CheckCircle className="h-4 w-4 text-primary-600" aria-hidden="true" />
                              {comp}
                            </span>
                          ),
                        )}
                      </div>
                    </div>
                  )}
                  {item.notes && (
                    <p className="mt-5 rounded-2xl border border-accent-400/40 bg-accent-400/10 px-4 py-3 text-sm leading-relaxed text-ink-900">
                      {item.notes}
                    </p>
                  )}
                </article>
              ))}
            </div>
            {whatsappConfirm && (
              <p className="pt-2 text-center text-sm text-slate-500">
                Still unsure it fits?{" "}
                <a
                  href={whatsappConfirm}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary-700 underline underline-offset-4 hover:text-primary-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                >
                  Confirm with the shop on WhatsApp
                </a>{" "}
                before you pay.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
