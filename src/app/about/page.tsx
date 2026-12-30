import Link from "next/link";
import { publicClient, publicSettings, safePublicQuery } from "@/lib/supabase/public";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "About Mekfidel Communication Ltd — phone repair tools, replacement screens and spare parts at Alaba International Market, Lagos.",
  alternates: { canonical: "/about" },
};

export const revalidate = 300;
import { OptimizedImage } from "@/components/ui/optimized-image";
import { safeUrl } from "@/lib/utils/safe-content";
import { copyKey, dedupeBy } from "@/lib/site/seo";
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
  const aboutText = (
    settings.about_text ||
    "We supply repair tools, screens and spare parts. Contact our team for help identifying the right part for your phone model and confirming availability."
  ).trim();
  // De-duplicate CMS entries against each other and the about text above,
  // so the same section entered twice does not render twice.
  const entries = dedupeBy(
    (info.data || []).filter((item) =>
    [
      "about",
      "story",
      "mission",
      "vision",
      "values",
      "business_description",
    ].some((key) => item.info_key?.includes(key)),
    ),
    (item) => copyKey(item.title, item.content),
  ).filter((item) => copyKey(item.content) !== copyKey(aboutText));
  return (
    <div className="min-h-screen">
      <section className="gradient-hero py-16 md:py-24">
        <div className="container-custom text-center">
          <p className="eyebrow eyebrow-center eyebrow-light mb-4">About Mekfidel</p>
          <h1 className="text-display-sm font-bold text-white sm:text-5xl lg:text-display">
            About {settings.company_name || "Mekfidel"}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lead text-blue-50">
            Phone repair tools, replacement screens and spare parts at Alaba
            International Market, Lagos.
          </p>
        </div>
      </section>
      <section className="section-padding">
        <div className="container-custom max-w-4xl space-y-12">
          <p className="whitespace-pre-line text-lead text-slate-600">
            {aboutText}
          </p>
          {entries.map((item) => (
            <article key={item.id} className="card space-y-4 p-7 sm:p-8">
              {item.title && (
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">{item.title}</h2>
              )}
              <p className="whitespace-pre-line leading-relaxed text-slate-600">
                {item.content}
              </p>
              {"image" in item && item.image && (
                <OptimizedImage
                  src={safeUrl(item.image, "")}
                  alt={item.title || "Mekfidel"}
                  width={1200}
                  height={800}
                  sizes="(max-width: 896px) 100vw, 896px"
                  className="max-h-96 w-full rounded-2xl object-cover ring-1 ring-slate-200"
                />
              )}
            </article>
          ))}
          {(stats.data || []).length > 0 && (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              {stats.data?.map((stat) => (
                <div
                  key={stat.id}
                  className="card relative overflow-hidden p-6 text-center before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-gradient-to-r before:from-blue-600 before:to-red-600"
                >
                  <p className="text-3xl font-bold tabular-nums tracking-tight text-blue-800">
                    {stat.value}
                    {stat.suffix}
                  </p>
                  <p>{stat.label}</p>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-4">
            <Link href="/products" className="btn-primary">
              Browse parts and tools
            </Link>
            <Link href="/contact" className="btn-outline">
              Contact the shop
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
