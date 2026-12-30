import { cloneElement } from "react";
import { OptimizedImage } from "@/components/ui/optimized-image";
import Link from "next/link";
import { publicClient, publicSettings, safePublicQuery } from "@/lib/supabase/public";
import { whatsappLink } from "@/lib/site/contact";
import { safeUrl } from "@/lib/utils/safe-content";
import { IconRenderer } from "@/components/ui/icon-renderer";
import { ServicesOverview } from "@/components/home/services-overview";
import { ProductCategories } from "@/components/home/product-categories";
import { FeaturedProducts } from "@/components/home/featured-products";
import { Testimonials } from "@/components/home/testimonials";
import { GoogleMapSection } from "@/components/home/google-map";
import { copyKey, dedupeBy } from "@/lib/site/seo";
import { TrustOrdering } from "@/components/home/trust-ordering";
import {
  ArrowRight,
  ClipboardCheck,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";

/** Hero search + compatibility entry, shared by the fallback and CMS hero. */
function HeroSearch() {
  return (
    <div className="mt-8 max-w-xl">
      <form
        action="/search"
        role="search"
        className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-lift"
      >
        <label className="sr-only" htmlFor="hero-search">
          Search screens, tools and spare parts
        </label>
        <Search className="ml-2 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
        <input
          id="hero-search"
          type="search"
          name="q"
          placeholder="Search by phone model, part or screen code…"
          className="min-h-[44px] min-w-0 flex-1 bg-transparent text-slate-900 outline-none placeholder:text-slate-500"
        />
        <button type="submit" className="btn-primary shrink-0 px-5">
          Search
        </button>
      </form>
      <p className="mt-3 text-sm text-blue-100">
        Not sure which screen fits?{" "}
        <Link
          href="/phone-screen-compatibility"
          className="inline-flex items-center gap-1 font-semibold text-white underline decoration-red-400 decoration-2 underline-offset-4 hover:decoration-white"
        >
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          Check screen compatibility
        </Link>
      </p>
    </div>
  );
}

const HERO_TRUST = [
  { icon: ShieldCheck, label: "Fit confirmed before you pay" },
  { icon: Users, label: "Retail & wholesale supply" },
  { icon: Truck, label: "Delivery fee agreed before dispatch" },
];
// ISR: cached storefront, refreshed at most every 5 minutes; every query
// below still falls back gracefully when Supabase is unavailable.
export const revalidate = 300;
export default async function HomePage() {
  const db = publicClient();
  const modules: Record<
    string,
    React.ReactElement<{ title?: string; subtitle?: string }>
  > = {
    services: <ServicesOverview />,
    categories: <ProductCategories />,
    product_categories: <ProductCategories />,
    featured_products: <FeaturedProducts />,
    testimonials: <Testimonials />,
    google_map: <GoogleMapSection />,
  };
  // Never hard-fail the homepage because the CMS/Supabase is unavailable
  // (paused project, missing env, RLS denial): fall back to static hero
  // copy plus the standard modules, each of which has its own empty state.
  const [settings, sectionsResult, cardsResult, statisticsResult] =
    await Promise.all([
      publicSettings(),
      safePublicQuery(
        db.from("homepage_sections").select("*").order("sort_order"),
        [],
      ),
      safePublicQuery(
        db
          .from("feature_cards")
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
          .eq("is_active", true)
          .order("sort_order"),
        [],
      ),
    ]);
  const sections = { data: sectionsResult.data };
  const cards = { data: cardsResult.data };
  const statistics = { data: statisticsResult.data };
  const cmsUnavailable =
    sectionsResult.unavailable ||
    cardsResult.unavailable ||
    statisticsResult.unavailable ||
    (sections.data || []).filter((section) => section.is_active).length === 0;
  // De-duplicate CMS sections: the same module (or identical copy) entered
  // twice in the CMS must not render twice on the homepage.
  const activeSections = dedupeBy(
    (sections.data || []).filter((section) => section.is_active),
    (section) =>
      modules[section.section_key]
        ? `module:${section.section_key === "product_categories" ? "categories" : section.section_key}`
        : copyKey(section.title, section.description),
  );
  const firstHeroSectionId = cmsUnavailable
    ? null
    : activeSections.find((section) => section.section_type === "hero")?.id;
  const whatsapp = whatsappLink(
    settings.whatsapp,
    "Hello Mekfidel, I need help finding the right phone part.",
  );
  return (
    <>
      {cmsUnavailable && (
        <section className="gradient-hero py-16 text-white sm:py-20 lg:py-24">
          <div className="container-custom">
            <p className="eyebrow eyebrow-light mb-4">
              <MapPin className="h-4 w-4 text-red-400" aria-hidden="true" />
              {settings.address}
            </p>
            <h1 className="max-w-3xl text-display-sm font-bold sm:text-5xl lg:text-display">
              {settings.homepage_hero_title}
            </h1>
            <p className="mt-5 max-w-2xl text-lead text-blue-50">
              {settings.homepage_hero_subtitle}
            </p>
            <HeroSearch />
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/products" className="btn-primary bg-white text-blue-800 shadow-lift hover:bg-blue-50 hover:text-blue-900">
                Browse parts and tools
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              {whatsapp && (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-green-700 px-6 py-3 font-semibold text-white transition duration-200 hover:bg-green-800 active:scale-[0.98]"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Order on WhatsApp
                </a>
              )}
            </div>
            <ul className="mt-10 grid max-w-3xl gap-3 sm:grid-cols-3">
              {HERO_TRUST.map((item) => (
                <li key={item.label} className="hero-chip">
                  <item.icon className="h-5 w-5 shrink-0 text-blue-200" aria-hidden="true" />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {activeSections.map((section) => {
          if (modules[section.section_key])
            return (
              <div key={section.id} className="min-h-[320px]">
                {cloneElement(modules[section.section_key], {
                  title: section.title || undefined,
                  subtitle: section.subtitle || undefined,
                })}
              </div>
            );
          const hero = section.section_type === "hero";
          // Only the first hero on the page gets the <h1>.
          const isPageHeading = hero && section.id === firstHeroSectionId;
          const hasHeroImage = Boolean(section.image || section.background_image);
          const features = (cards.data || []).filter(
            (card) => card.section_id === section.id,
          );
          return (
            <section
              key={section.id}
              className={
                hero ? "gradient-hero py-16 text-white sm:py-20 lg:py-24" : "section-padding"
              }
              style={{
                backgroundColor: section.background_color || undefined,
                color: section.color || undefined,
              }}
            >
              <div className="container-custom">
                <div
                  className={
                    hero
                      ? hasHeroImage
                        ? "grid items-center gap-12 lg:grid-cols-2"
                        : // No image: single column, no empty half-hero.
                          "max-w-3xl"
                      : "mx-auto max-w-4xl text-center"
                  }
                >
                  <div>
                    {section.subtitle && (
                      <p className={`eyebrow mb-4 ${hero ? "eyebrow-light" : ""}`}>
                        {section.subtitle}
                      </p>
                    )}
                    {isPageHeading ? (
                      <h1 className="text-display-sm font-bold sm:text-5xl lg:text-display">
                        {section.title}
                      </h1>
                    ) : hero ? (
                      <h2 className="text-display-sm font-bold sm:text-5xl lg:text-display">
                        {section.title}
                      </h2>
                    ) : (
                      <h2 className="section-title">{section.title}</h2>
                    )}
                    {section.description && (
                      <p
                        className={`mt-5 whitespace-pre-line text-lead ${
                          hero ? "text-blue-50" : "text-slate-600"
                        }`}
                      >
                        {section.description}
                      </p>
                    )}
                    {isPageHeading && <HeroSearch />}
                    {section.button_text && section.button_url && (
                      <Link
                        href={safeUrl(section.button_url)}
                        className={`mt-7 ${hero ? "btn-primary bg-white text-blue-800 shadow-lift hover:bg-blue-50 hover:text-blue-900" : "btn-primary"}`}
                      >
                        {section.button_text}
                        <ArrowRight className="h-5 w-5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                  {(section.image || section.background_image) && (
                    <OptimizedImage
                      src={safeUrl(
                        section.image || section.background_image,
                        "",
                      )}
                      alt={section.title || "Mekfidel"}
                      className="max-h-96 w-full rounded-3xl object-cover shadow-lift ring-1 ring-white/20"
                      width={1200}
                      height={800}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      priority={hero}
                      loading={hero ? "eager" : "lazy"}
                    />
                  )}
                </div>
                {features.length > 0 && (
                  <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {features.map((card) => (
                      <article
                        key={card.id}
                        className="card card-hover p-6 text-left text-slate-900"
                      >
                        <IconRenderer
                          library={card.icon_library || "lucide"}
                          iconName={card.icon_name || "Package"}
                          className={`mb-5 h-12 w-12 rounded-2xl p-3 ring-1 ring-inset ring-blue-100 ${card.icon_color || "text-blue-700 bg-blue-50"}`}
                        />
                        <h3 className="text-lg font-bold text-slate-900">{card.title}</h3>
                        <p className="mt-2 leading-relaxed text-slate-600">{card.description}</p>
                        {card.url && (
                          <Link
                            href={safeUrl(card.url)}
                            className="mt-4 inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800"
                          >
                            Learn more
                            <span className="sr-only"> about {card.title}</span>
                          </Link>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
      })}
      {(statistics.data || []).filter(
        (stat) => stat.context === "homepage" || stat.context === "home",
      ).length > 0 && (
        <section className="container-custom grid grid-cols-2 gap-5 py-10 md:grid-cols-4">
          {(statistics.data || [])
            .filter(
              (stat) => stat.context === "homepage" || stat.context === "home",
            )
            .map((stat) => (
              <div key={stat.id} className="card relative overflow-hidden p-6 text-center before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-gradient-to-r before:from-blue-600 before:to-red-600">
                <p className="text-3xl font-bold tabular-nums tracking-tight text-blue-800">
                  {stat.value}
                  {stat.suffix}
                </p>
                <p className="mt-1 text-sm font-medium text-slate-600">{stat.label}</p>
              </div>
            ))}
        </section>
      )}
      <TrustOrdering />
      {Object.entries(modules)
        .filter(
          ([key]) =>
            key !== "product_categories" &&
            !(sections.data || []).some(
              (section) =>
                section.section_key === key ||
                (key === "categories" &&
                  section.section_key === "product_categories"),
            ),
        )
        .map(([key, module]) => (
          <div key={key} className="min-h-[320px]">
            {module}
          </div>
        ))}
    </>
  );
}
