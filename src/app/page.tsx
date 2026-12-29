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
import { ShieldCheck, Truck, Wallet, SearchCheck, MessageCircle, ArrowRight, Wrench, Smartphone, PackageCheck } from "lucide-react";
export const dynamic = "force-dynamic";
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
  const whatsapp = whatsappLink(
    settings.whatsapp,
    "Hello Mekfidel, I need help finding the right phone part.",
  );
  return (
    <>
      {cmsUnavailable && (
        <section className="ink-panel relative overflow-hidden text-white">
          <div className="container-custom relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="eyebrow eyebrow-light mb-5">{settings.address}</p>
              <h1 className="font-display max-w-3xl text-4xl font-bold leading-[1.04] sm:text-5xl lg:text-[4.2rem]">
                {settings.homepage_hero_title}
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-100">
                {settings.homepage_hero_subtitle}
              </p>
              <div className="mt-9 flex flex-wrap gap-3.5">
                <Link href="/products" className="btn-accent text-base">
                  Shop parts &amp; tools <ArrowRight className="h-5 w-5" />
                </Link>
                {whatsapp && (
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-whatsapp text-base">
                    <MessageCircle className="h-5 w-5" /> Order on WhatsApp
                  </a>
                )}
                <Link href="/phone-screen-compatibility" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10">
                  <SearchCheck className="h-5 w-5 text-accent-400" /> Check compatibility
                </Link>
              </div>
              <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium text-ink-100">
                <li className="inline-flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary-300" /> Checked before dispatch</li>
                <li className="inline-flex items-center gap-2"><Truck className="h-5 w-5 text-primary-300" /> Nationwide delivery</li>
                <li className="inline-flex items-center gap-2"><Wallet className="h-5 w-5 text-primary-300" /> Pay after we confirm</li>
              </ul>
            </div>
            <HeroVisual />
          </div>
        </section>
      )}
      {(sections.data || [])
        .filter((section) => section.is_active)
        .map((section) => {
          if (modules[section.section_key])
            return (
              <div key={section.id}>
                {cloneElement(modules[section.section_key], {
                  title: section.title || undefined,
                  subtitle: section.subtitle || undefined,
                })}
              </div>
            );
          const hero = section.section_type === "hero";
          const features = (cards.data || []).filter(
            (card) => card.section_id === section.id,
          );
          return (
            <section
              key={section.id}
              className={
                hero ? "ink-panel relative overflow-hidden text-white" : "section-padding"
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
                      ? "grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.15fr_0.85fr]"
                      : "mx-auto max-w-4xl text-center"
                  }
                >
                  <div>
                    {section.subtitle && (
                      <p className={hero ? "eyebrow eyebrow-light mb-5" : "eyebrow mb-4 justify-center"}>
                        {section.subtitle}
                      </p>
                    )}
                    {hero ? (
                      <h1 className="font-display text-4xl font-bold leading-[1.04] sm:text-5xl lg:text-[4.2rem]">
                        {section.title}
                      </h1>
                    ) : (
                      <h2 className="section-title">{section.title}</h2>
                    )}
                    {section.description && (
                      <p className={hero ? "mt-6 whitespace-pre-line text-lg leading-relaxed text-ink-100" : "mt-5 whitespace-pre-line text-lg leading-relaxed text-ink-600"}>
                        {section.description}
                      </p>
                    )}
                    {(hero || (section.button_text && section.button_url)) && (
                      <>
                      <div className="mt-9 flex flex-wrap gap-3.5">
                        <Link href={safeUrl(section.button_url || "/products")} className="btn-accent text-base">
                          {section.button_text || "Shop parts & tools"} <ArrowRight className="h-5 w-5" />
                        </Link>
                        {hero && whatsapp && (
                          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-whatsapp text-base">
                            <MessageCircle className="h-5 w-5" /> Order on WhatsApp
                          </a>
                        )}
                        {hero && (
                          <Link href="/phone-screen-compatibility" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10">
                            <SearchCheck className="h-5 w-5 text-accent-400" /> Check compatibility
                          </Link>
                        )}
                      </div>
                      {hero && (
                        <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium text-ink-100">
                          <li className="inline-flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary-300" /> Checked before dispatch</li>
                          <li className="inline-flex items-center gap-2"><Truck className="h-5 w-5 text-primary-300" /> Nationwide delivery</li>
                          <li className="inline-flex items-center gap-2"><Wallet className="h-5 w-5 text-primary-300" /> Pay after we confirm</li>
                        </ul>
                      )}
                      </>
                    )}
                  </div>
                  {hero && !section.image && !section.background_image && <HeroVisual />}
                  {(section.image || section.background_image) && (
                    <OptimizedImage
                      src={safeUrl(
                        section.image || section.background_image,
                        "",
                      )}
                      alt={section.title || "Mekfidel"}
                      className="max-h-[30rem] w-full rounded-[2rem] object-cover shadow-soft ring-1 ring-white/20"
                      loading={hero ? "eager" : "lazy"}
                    />
                  )}
                </div>
                {features.length > 0 && (
                  <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {features.map((card) => (
                      <article
                        key={card.id}
                        className="card card-hover p-7 text-left"
                      >
                        <IconRenderer
                          library={card.icon_library || "lucide"}
                          iconName={card.icon_name || "Package"}
                          className={`mb-5 h-12 w-12 rounded-2xl p-2.5 ${card.icon_color || "text-primary-700 bg-primary-50"}`}
                        />
                        <h3 className="font-display text-lg font-bold text-ink-950">{card.title}</h3>
                        <p className="mt-2 leading-relaxed text-ink-600">{card.description}</p>
                        {card.url && (
                          <Link
                            href={safeUrl(card.url)}
                            className="mt-4 inline-flex items-center gap-1.5 font-semibold text-primary-700 hover:text-primary-800"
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
              <div key={stat.id} className="card p-7 text-center">
                <p className="font-display text-4xl font-bold text-primary-700">
                  {stat.value}
                  {stat.suffix}
                </p>
                <p className="mt-1.5 text-sm font-medium text-ink-500">{stat.label}</p>
              </div>
            ))}
        </section>
      )}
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
          <div key={key}>{module}</div>
        ))}

      <section className="section-padding">
        <div className="container-custom">
          <p className="eyebrow mb-3">Simple &amp; safe</p>
          <h2 className="section-title max-w-2xl">Order in three steps, pay only after we confirm</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { icon: SearchCheck, step: "01", title: "Find the right part", text: "Browse the catalogue or check screen compatibility for your exact phone model. Not sure? Ask us on WhatsApp before you buy." },
              { icon: PackageCheck, step: "02", title: "We confirm everything", text: "Send your order request and we confirm availability plus the exact delivery fee — it depends on the size and quantity of goods and your location." },
              { icon: Wallet, step: "03", title: "Pay your way", text: "Bank transfer, cash on delivery, or pay after shop confirmation. Your part is checked before dispatch, anywhere in Nigeria." },
            ].map((item) => (
              <article key={item.step} className="card card-hover relative overflow-hidden p-8">
                <span className="font-display absolute -right-1 top-3 text-6xl font-bold text-primary-50">{item.step}</span>
                <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-ink-950 text-accent-400 shadow-soft">
                  <item.icon className="h-7 w-7" />
                </span>
                <h3 className="font-display relative mt-6 text-xl font-bold text-ink-950">{item.title}</h3>
                <p className="relative mt-2.5 leading-relaxed text-ink-600">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="container-custom pb-16 md:pb-24">
        <div className="ink-panel relative overflow-hidden rounded-[2rem] px-6 py-12 text-white shadow-soft sm:px-12">
          <div className="relative flex flex-wrap items-center justify-between gap-8">
            <div className="max-w-2xl">
              <p className="eyebrow eyebrow-light mb-4">Not sure which screen fits?</p>
              <h2 className="font-display text-3xl font-bold leading-tight sm:text-4xl">Send us your phone model — we will match the part before you pay.</h2>
              <p className="mt-4 leading-relaxed text-ink-100">Wrong screens waste money and time. Chat with the shop, confirm compatibility, then order with confidence.</p>
            </div>
            <div className="flex flex-wrap gap-3.5">
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-whatsapp text-base">
                  <MessageCircle className="h-5 w-5" /> Ask on WhatsApp
                </a>
              )}
              <Link href="/faq" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10">
                Read FAQs <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function HeroVisual() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="relative mx-auto aspect-[4/5] max-w-[340px] rotate-2 rounded-[2.6rem] border border-white/25 bg-white/10 p-3 shadow-soft backdrop-blur">
        <div className="flex h-full flex-col overflow-hidden rounded-[2.1rem] bg-ink-950">
          <div className="flex items-center justify-between px-5 pt-5 text-[11px] font-semibold text-ink-300">
            <span>MEKFIDEL</span><span className="rounded-full bg-primary-600 px-2.5 py-1 text-white">In stock</span>
          </div>
          <div className="mx-5 mt-5 flex flex-1 items-center justify-center rounded-3xl bg-gradient-to-br from-primary-600 via-primary-700 to-ink-900">
            <Smartphone className="h-28 w-28 text-white/90" strokeWidth={1.2} />
          </div>
          <div className="space-y-2.5 px-5 py-5">
            <div className="h-3 w-3/4 rounded-full bg-white/25" />
            <div className="h-3 w-1/2 rounded-full bg-white/15" />
            <div className="flex items-center justify-between pt-1">
              <span className="font-display text-lg font-bold text-accent-400">Checked ✓</span>
              <span className="rounded-full bg-accent-400 px-3.5 py-1.5 text-xs font-bold text-ink-950">Order</span>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -left-2 top-10 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-ink-950 shadow-soft sm:left-2">
        <Wrench className="h-5 w-5 text-primary-600" />
        <span className="text-sm font-bold leading-tight">Repair tools<br /><span className="font-medium text-ink-500">pro &amp; starter kits</span></span>
      </div>
      <div className="absolute -right-1 bottom-12 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-ink-950 shadow-soft sm:right-2">
        <Truck className="h-5 w-5 text-primary-600" />
        <span className="text-sm font-bold leading-tight">Nationwide<br /><span className="font-medium text-ink-500">delivery confirmed first</span></span>
      </div>
    </div>
  );
}
