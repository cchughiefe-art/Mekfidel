import Link from "next/link";
import { ArrowRight, MapPin, MessageCircle } from "lucide-react";
import { publicClient, publicSettings, safePublicQuery } from "@/lib/supabase/public";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "About Mekfidel Communication Ltd — phone repair tools, replacement screens and spare parts at Alaba International Market, Lagos.",
};
import { OptimizedImage } from "@/components/ui/optimized-image";
import { safeUrl } from "@/lib/utils/safe-content";
export default async function AboutPage() {
  const db = publicClient();
  const [settings, infoResult, statsResult] = await Promise.all([
    publicSettings(),
    safePublicQuery(
      db
        .from("company_info")
        .select("*")
        .eq("is_active", true)
        .order("sort_order"),
      [],
    ),
    safePublicQuery(
      db
        .from("statistics")
        .select("*")
        .eq("is_verified", true)
        .eq("context", "about")
        .eq("is_active", true)
        .order("sort_order"),
      [],
    ),
  ]);
  const info = { data: infoResult.data };
  const stats = { data: statsResult.data };
  const entries = (info.data || []).filter((item) =>
    [
      "about",
      "story",
      "mission",
      "vision",
      "values",
      "business_description",
    ].some((key) => item.info_key?.includes(key)),
  );
  return (
    <div className="min-h-screen bg-white">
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
            About us
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-bold tracking-tight md:text-6xl">
            About {settings.company_name || "Mekfidel"}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
            Phone repair tools, replacement screens and spare parts at Alaba
            International Market, Lagos.
          </p>
          <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white/80">
            <MapPin className="h-4 w-4 text-accent-400" aria-hidden="true" />
            {settings.address || "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos"}
          </p>
        </div>
      </section>

      <section className="bg-primary-50/40 py-14 md:py-20">
        <div className="container-custom max-w-4xl space-y-12">
          <p className="whitespace-pre-line text-lg leading-relaxed text-slate-700 md:text-xl md:leading-relaxed">
            {settings.about_text ||
              "We supply repair tools, screens and spare parts. Contact our team for help identifying the right part for your phone model and confirming availability."}
          </p>

          {entries.map((item) => (
            <article
              key={item.id}
              className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm md:p-10"
            >
              {item.title && (
                <h2 className="flex items-start gap-3 font-display text-2xl font-bold tracking-tight text-ink-950 md:text-3xl">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-6 w-1.5 shrink-0 rounded-full bg-accent-400"
                  />
                  {item.title}
                </h2>
              )}
              <p className="whitespace-pre-line leading-relaxed text-slate-600">
                {item.content}
              </p>
              {"image" in item && item.image && (
                <OptimizedImage
                  src={safeUrl(item.image, "")}
                  alt={item.title || "Mekfidel"}
                  className="max-h-96 w-full rounded-3xl object-cover ring-1 ring-black/5"
                />
              )}
            </article>
          ))}

          {(stats.data || []).length > 0 && (
            <div className="relative overflow-hidden rounded-3xl bg-ink-950 px-6 py-10 text-white sm:px-10">
              <div
                aria-hidden="true"
                className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary-500/25 blur-3xl"
              />
              <div className="relative grid grid-cols-2 gap-8 md:grid-cols-4">
                {stats.data?.map((stat) => (
                  <div key={stat.id} className="text-center md:text-left">
                    <p className="font-display text-3xl font-bold tracking-tight md:text-4xl">
                      {stat.value}
                      <span className="text-accent-400">{stat.suffix}</span>
                    </p>
                    <p className="mt-1.5 text-sm font-medium text-white/65">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Link
              href="/products"
              className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl bg-primary-600 px-7 py-3.5 font-semibold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40 active:bg-primary-800"
            >
              Browse parts and tools
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl border-2 border-primary-600 bg-white px-7 py-3.5 font-semibold text-primary-700 transition hover:bg-primary-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              Contact the shop
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
