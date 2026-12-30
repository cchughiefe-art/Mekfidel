"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSettings } from "@/hooks/use-supabase-query";
import { safeUrl } from "@/lib/utils/safe-content";
import { fetchWithTimeout } from "@/lib/site/fetch-timeout";
import { FALLBACK_CATEGORIES } from "@/lib/site/fallback-content";
import { dedupeBy } from "@/lib/site/seo";
import { displayPhone, telLink, whatsappLink } from "@/lib/site/contact";
import { createClient } from "@/lib/supabase/client";
import type { Category } from "@/types";
import { Clock, Mail, MapPin, MessageCircle, Phone, Smartphone } from "lucide-react";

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
type FooterLink = { label: string; href: string };

const DEFAULT_QUICK_LINKS: FooterLink[] = [
  { label: "Products", href: "/products" },
  { label: "Phone Screen Compatibility", href: "/phone-screen-compatibility" },
  { label: "Services", href: "/services" },
  { label: "About Us", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact Us", href: "/contact" },
];

const FALLBACK_ADDRESS =
  "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos";

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetchWithTimeout(url, {}, 8000);
  if (!response.ok) throw new Error("Footer content could not be loaded");
  return response.json() as Promise<T>;
}

/**
 * One consistent full footer on every storefront page. CMS sections/menus
 * enhance it, but the columns are always populated from real data
 * (categories come from the same query the homepage uses, so footer and
 * home category links can never point at different slugs) or from honest
 * fallbacks when the CMS is empty/unreachable — never empty columns.
 */
export function Footer() {
  const { data: settings } = useSettings();
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { data: sections = [] } = useQuery<FooterSection[]>({
    queryKey: ["public-footer"],
    queryFn: () => fetchJson("/api/footer"),
  });
  const { data: social = [] } = useQuery<SocialLink[]>({
    queryKey: ["public-social"],
    queryFn: () => fetchJson("/api/social-links"),
  });
  const { data: menus = [] } = useQuery<MenuLink[]>({
    queryKey: ["public-footer-navigation"],
    queryFn: () => fetchJson("/api/navigation"),
  });
  // Same query key/shape as the homepage ProductCategories module.
  const { data: categories } = useQuery({
    queryKey: ["public-categories"],
    queryFn: async () => {
      const { data, error } = await createClient()
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("order", { ascending: true });
      if (error) throw error;
      return (data || []) as Category[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const newsletter = sections.find(
    (section) => section.section_key === "newsletter",
  );
  const sectionByKey = (key: string) =>
    sections.find((section) => section.section_key === key);
  const sectionLinks = (section?: FooterSection): FooterLink[] =>
    (Array.isArray(section?.links) ? section.links : [])
      .map((link) => ({
        label: (link.label || link.name || "").trim(),
        href: safeUrl(link.url || link.href),
      }))
      .filter((link) => link.label && link.href !== "#");
  const menuLinks = (location: string): FooterLink[] =>
    menus
      .filter((item) => item.location === location)
      .map((item) => ({ label: item.label, href: safeUrl(item.url) }))
      .filter((link) => link.label && link.href !== "#");

  const quickLinks = dedupeBy(
    [
      ...menuLinks("footer_quick"),
      ...sectionLinks(sectionByKey("quick_links")),
      ...DEFAULT_QUICK_LINKS,
    ],
    (link) => link.href,
  ).slice(0, 8);

  const categoryLinks: FooterLink[] = (
    categories?.length ? categories : FALLBACK_CATEGORIES
  )
    .slice(0, 8)
    .map((cat) => ({
      label: cat.name,
      href: cat.slug ? `/products?category=${cat.slug}` : "/products",
    }));

  const companySection = sectionByKey("company");
  const contactSection = sectionByKey("contact");
  const extraSections = dedupeBy(
    sections.filter(
      (section) =>
        !["newsletter", "company", "contact", "quick_links", "categories"].includes(
          section.section_key,
        ) &&
        (section.content?.trim() || sectionLinks(section).length > 0),
    ),
    (section) => section.title.trim().toLowerCase(),
  );

  const phone = displayPhone(settings?.phone);
  const whatsapp = whatsappLink(settings?.whatsapp);
  const socialLinks = social.filter((link) => /^https?:\/\//i.test(link.url));

  const linkList = (links: FooterLink[], label: string) => (
    <nav aria-label={label}>
      <ul className="space-y-1">
        {links.map((link) => (
          <li key={`${link.href}-${link.label}`}>
            <Link
              href={link.href}
              className="group flex min-h-[36px] items-center gap-2 text-sm text-slate-300 transition hover:text-white"
            >
              <span
                className="h-px w-3 bg-blue-500 transition-all duration-200 group-hover:w-5 group-hover:bg-red-500"
                aria-hidden="true"
              />
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <footer className="relative bg-navy-950 text-slate-300">
      <div className="h-[3px] bg-gradient-to-r from-blue-600 via-blue-500 to-red-600" aria-hidden="true" />
      {newsletter && (
        <section className="border-b border-white/10 bg-white/[0.03]">
          <div className="container-custom max-w-2xl py-14 text-center">
            <p className="eyebrow eyebrow-center eyebrow-light mb-3">Stay updated</p>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {newsletter.title}
            </h2>
            <p className="my-4 leading-relaxed text-slate-300">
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
                  const response = await fetchWithTimeout(
                    "/api/newsletter",
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        email: new FormData(form).get("email"),
                        consent: true,
                      }),
                    },
                    10000,
                  );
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
                className="min-h-[52px] min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-white placeholder:text-slate-400 transition hover:border-white/25 focus:border-blue-400 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
              />
              <button
                disabled={submitting}
                type="submit"
                className="btn-primary"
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
      <div className="container-custom grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <section>
          <div className="mb-4 flex items-center gap-3">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-blue-600">
              <Smartphone className="h-5 w-5 text-white" aria-hidden="true" />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-600 ring-2 ring-navy-950" aria-hidden="true" />
            </span>
            <h2 className="font-bold tracking-tight text-white">
              {companySection?.title || settings?.company_name || "Mekfidel"}
            </h2>
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {companySection?.content ||
              settings?.footer_text ||
              "Phone repair tools, replacement screens and spare parts."}
          </p>
          {socialLinks.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {socialLinks.map((link) => (
                <a
                  key={link.id}
                  href={safeUrl(link.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/15 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-blue-400 hover:text-white"
                >
                  {link.label || link.platform}
                </a>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-5 text-sm font-bold uppercase tracking-eyebrow text-white">
            {sectionByKey("quick_links")?.title || "Quick Links"}
          </h2>
          {linkList(quickLinks, "Quick links")}
        </section>

        <section>
          <h2 className="mb-5 text-sm font-bold uppercase tracking-eyebrow text-white">
            {sectionByKey("categories")?.title || "Categories"}
          </h2>
          {linkList(categoryLinks, "Product categories")}
        </section>

        <section>
          <h2 className="mb-5 text-sm font-bold uppercase tracking-eyebrow text-white">
            {contactSection?.title || "Contact Us"}
          </h2>
          <address className="space-y-3 text-sm not-italic">
            <p className="flex gap-2.5 leading-relaxed">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>{settings?.address || FALLBACK_ADDRESS}</span>
            </p>
            {phone && (
              <a className="flex items-center gap-2.5 font-medium text-slate-200 transition hover:text-white" href={telLink(settings?.phone) || undefined}>
                <Phone className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                {phone}
              </a>
            )}
            {settings?.email && (
              <a
                className="flex items-center gap-2.5 break-all text-slate-200 transition hover:text-white"
                href={"mailto:" + settings.email}
              >
                <Mail className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                {settings.email}
              </a>
            )}
            {whatsapp && (
              <a
                className="flex items-center gap-2.5 font-medium text-slate-200 transition hover:text-white"
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4 shrink-0 text-green-400" aria-hidden="true" />
                Chat on WhatsApp
              </a>
            )}
            <p className="flex items-center gap-2.5"><Clock className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />{settings?.business_hours || "Mon - Sat: 8AM - 6PM"}</p>
          </address>
        </section>

        {extraSections.map((section) => (
          <section key={section.id}>
            <h2 className="mb-5 text-sm font-bold uppercase tracking-eyebrow text-white">{section.title}</h2>
            {section.content && (
              <p className="whitespace-pre-line text-sm leading-relaxed">
                {section.content}
              </p>
            )}
            {sectionLinks(section).length > 0 && (
              <div className="mt-3">
                {linkList(sectionLinks(section), section.title)}
              </div>
            )}
          </section>
        ))}
      </div>
      <div className="container-custom flex flex-col gap-4 border-t border-white/10 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
        <p>
          ©{" "}
          {new Date().getFullYear()}{" "}
          {settings?.company_name || "Mekfidel Communication Ltd"}. All rights
          reserved.
        </p>
        <nav aria-label="Policies" className="flex flex-wrap gap-x-5 gap-y-2 font-medium [&_a:hover]:text-white [&_a]:transition">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/return-policy">Returns</Link>
        </nav>
      </div>
    </footer>
  );
}
