"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSettings } from "@/hooks/use-supabase-query";
import { safeUrl } from "@/lib/utils/safe-content";
import { Smartphone, MapPin, Phone, Mail, Clock, ArrowRight } from "lucide-react";
import { displayPhone, telLink, whatsappLink } from "@/lib/site/contact";
type FooterSection = {
  id: string;
  section_key: string;
  title: string;
  content: string;
  links: Array<{
    label?: string;
    name?: string;
    url?: string;
    href?: string;
  }> | null;
};
type MenuLink = { id: string; label: string; url: string; location: string };
type SocialLink = { id: string; label: string; platform: string; url: string };
export function Footer() {
  const { data: settings } = useSettings();
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { data: sections = [] } = useQuery<FooterSection[]>({
    queryKey: ["public-footer"],
    queryFn: async () => {
      const response = await fetch("/api/footer");
      if (!response.ok) throw new Error("Footer could not be loaded");
      return response.json();
    },
  });
  const { data: social = [] } = useQuery<SocialLink[]>({
    queryKey: ["public-social"],
    queryFn: async () => {
      const response = await fetch("/api/social-links");
      if (!response.ok) throw new Error("Social links could not be loaded");
      return response.json();
    },
  });
  const { data: menus = [] } = useQuery<MenuLink[]>({
    queryKey: ["public-footer-navigation"],
    queryFn: async () => {
      const response = await fetch("/api/navigation");
      if (!response.ok) throw new Error("Footer links could not be loaded");
      return response.json();
    },
  });
  const newsletter = sections.find(
    (section) => section.section_key === "newsletter",
  );
  return (
    <footer className="ink-panel text-ink-100">
      {newsletter && (
        <section className="border-b border-white/10">
          <div className="container-custom max-w-2xl py-12 text-center">
            <h2 className="font-display text-3xl font-bold text-white">
              {newsletter.title}
            </h2>
            <p className="my-4">
              {newsletter.content || "Get updates about products and offers."}
            </p>
            <form
              className="flex flex-col gap-3 sm:flex-row"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                setSubmitting(true);
                setFeedback("");
                try {
                  const response = await fetch("/api/newsletter", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      email: new FormData(form).get("email"),
                      consent: true,
                    }),
                  });
                  const body = await response.json();
                  if (!response.ok)
                    throw new Error(body.error || "Could not subscribe");
                  setFeedback("Subscription saved. Thank you!");
                  form.reset();
                } catch (error) {
                  setFeedback(
                    error instanceof Error ? error.message : "Try again later.",
                  );
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              <label className="sr-only" htmlFor="newsletter-email">
                Email address
              </label>
              <input
                id="newsletter-email"
                required
                type="email"
                name="email"
                maxLength={254}
                autoComplete="email"
                placeholder="Your email address"
                className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-white placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-accent-400"
              />
              <button
                disabled={submitting}
                type="submit"
                className="btn-accent"
              >
                {submitting ? "Saving…" : "Subscribe"}
              </button>
            </form>
            <p className="mt-3 text-xs">
              By subscribing, you agree to receive updates.{" "}
              <Link href="/privacy" className="underline">
                Privacy policy
              </Link>
            </p>
            <p role="status" className="mt-3 text-sm">
              {feedback}
            </p>
          </div>
        </section>
      )}
      <div className="container-custom grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <section>
          <Link href="/" className="flex items-center gap-3">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 shadow-lift ring-1 ring-white/20">
              <Smartphone className="h-6 w-6 text-white" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent-400 ring-2 ring-[#0a1830]" />
            </span>
            <span>
              <span className="font-display block text-2xl font-bold leading-none text-white">Mekfidel</span>
              <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.24em] text-accent-300">Communication Ltd</span>
            </span>
          </Link>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink-200">
            {settings?.footer_text || "Phone repair tools, replacement screens and spare parts — checked before dispatch, delivered across Nigeria."}
          </p>
          {whatsappLink(settings?.whatsapp, "Hello Mekfidel, I need help finding the right phone part.") && (
            <a href={whatsappLink(settings?.whatsapp, "Hello Mekfidel, I need help finding the right phone part.")!} target="_blank" rel="noopener noreferrer" className="btn-whatsapp mt-6 !px-5 !py-2.5 text-sm">
              Chat on WhatsApp <ArrowRight className="h-4 w-4" />
            </a>
          )}
        </section>
        <nav aria-label="Shop">
          <h2 className="mb-5 font-display text-base font-bold uppercase tracking-wider text-white">Shop</h2>
          <ul className="space-y-3 text-sm">
            {[["All products","/products"],["Screen compatibility","/phone-screen-compatibility"],["Services","/services"],["Blog","/blog"]].map(([label,href])=>(
              <li key={href}><Link href={href} className="text-ink-200 transition hover:text-accent-300">{label}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Help">
          <h2 className="mb-5 font-display text-base font-bold uppercase tracking-wider text-white">Help</h2>
          <ul className="space-y-3 text-sm">
            {[["Contact us","/contact"],["FAQs","/faq"],["About us","/about"],["Returns","/return-policy"],["Terms","/terms"]].map(([label,href])=>(
              <li key={href}><Link href={href} className="text-ink-200 transition hover:text-accent-300">{label}</Link></li>
            ))}
          </ul>
        </nav>
        <section>
          <h2 className="mb-5 font-display text-base font-bold uppercase tracking-wider text-white">Visit / call</h2>
          <address className="space-y-3.5 text-sm not-italic text-ink-200">
            {settings?.address && <p className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />{settings.address}</p>}
            {telLink(settings?.phone) && <a className="flex gap-2.5 hover:text-accent-300" href={telLink(settings?.phone)!}><Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />{displayPhone(settings?.phone)}</a>}
            {settings?.email && <a className="flex gap-2.5 break-all hover:text-accent-300" href={"mailto:"+settings.email}><Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />{settings.email}</a>}
            {settings?.business_hours && <p className="flex gap-2.5"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />{settings.business_hours}</p>}
          </address>
        </section>
        {sections
          .filter((section) => !["newsletter","company","contact","quick_links","categories"].includes(section.section_key))
          .map((section) => (
            <section key={section.id}>
              <h2 className="mb-4 font-display font-bold text-white">{section.title}</h2>
              {section.content && (
                <p className="whitespace-pre-line text-sm leading-relaxed">
                  {section.content}
                </p>
              )}
              {section.section_key === "company" && (
                <>
                  <p className="text-sm leading-relaxed">
                    {settings?.footer_text ||
                      "Phone repair tools, replacement screens and spare parts."}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {social
                      .filter((link) => /^https?:\/\//i.test(link.url))
                      .map((link) => (
                        <a
                          key={link.id}
                          href={safeUrl(link.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="chip !bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
                        >
                          {link.label || link.platform}
                        </a>
                      ))}
                  </div>
                </>
              )}
              {section.section_key === "contact" && (
                <address className="space-y-2 text-sm not-italic">
                  <p>{settings?.address}</p>
                  {settings?.phone && (
                    <a
                      className="block"
                      href={
                        "tel:" + String(settings.phone).replace(/[^+0-9]/g, "")
                      }
                    >
                      {settings.phone}
                    </a>
                  )}
                  {settings?.email && (
                    <a
                      className="block break-all"
                      href={"mailto:" + settings.email}
                    >
                      {settings.email}
                    </a>
                  )}
                  <p>{settings?.business_hours}</p>
                </address>
              )}
              {menus.filter(
                (item) =>
                  item.location ===
                  (
                    {
                      quick_links: "footer_quick",
                      categories: "footer_categories",
                      company: "footer_main",
                    } as Record<string, string>
                  )[section.section_key],
              ).length > 0 && (
                <ul className="mt-3 space-y-2">
                  {menus
                    .filter(
                      (item) =>
                        item.location ===
                        (
                          {
                            quick_links: "footer_quick",
                            categories: "footer_categories",
                            company: "footer_main",
                          } as Record<string, string>
                        )[section.section_key],
                    )
                    .map((item) => (
                      <li key={item.id}>
                        <Link
                          href={safeUrl(item.url)}
                          className="text-sm text-ink-200 transition hover:text-accent-300"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              )}
              {Array.isArray(section.links) && (
                <ul className="mt-3 space-y-2">
                  {section.links.map((link, index) => (
                    <li key={index}>
                      <Link
                        href={safeUrl(link.url || link.href)}
                        className="text-sm text-ink-200 transition hover:text-accent-300"
                      >
                        {link.label || link.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
      </div>
      <div className="container-custom flex flex-col gap-4 border-t border-white/10 py-7 text-xs text-ink-300 sm:flex-row sm:justify-between">
        <p>{`© ${new Date().getFullYear()} ${settings?.company_name || "Mekfidel"}`}</p>
        <nav aria-label="Policies" className="flex flex-wrap gap-5">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/return-policy">Returns</Link>
        </nav>
      </div>
    </footer>
  );
}
