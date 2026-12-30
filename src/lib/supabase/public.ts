import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { normalizePhoneDigits } from "@/lib/site/contact";
import { PUBLIC_SETTINGS_SELECT } from "@/lib/site/settings-columns";

export { PUBLIC_SETTINGS_COLUMNS, PUBLIC_SETTINGS_SELECT } from "@/lib/site/settings-columns";

/**
 * Public (storefront) Supabase access.
 *
 * Production lesson (Dec 2026): the Supabase project was paused/inactive
 * while the old production deployment still ran code that threw on any
 * settings/CMS error, so every content page rendered "This page could not
 * be loaded" and page titles were empty. Public pages must therefore never
 * hard-fail because Supabase is paused, unreachable, misconfigured or
 * RLS-denied: they render static fallback content and a clear
 * catalogue-unavailable state instead.
 */

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://mekfidel.vercel.app";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export function publicClient() {
  // Placeholder endpoint when unconfigured so callers get a normal query
  // error (handled by safePublicQuery) instead of a constructor throw.
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://unconfigured.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "unconfigured-anon-key",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export interface SafeQueryResult<T> {
  data: T;
  /** True when Supabase was unreachable/paused/denied or timed out. */
  unavailable: boolean;
}

/**
 * Run a Supabase query (or any promise of { data, error }) with a timeout,
 * converting every failure mode into `{ data: fallback, unavailable: true }`.
 */
export async function safePublicQuery<T>(
  query: PromiseLike<{ data: T | null; error: unknown }>,
  fallback: T,
  timeoutMs = 4000,
): Promise<SafeQueryResult<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      Promise.resolve(query),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Supabase query timed out")),
          timeoutMs,
        );
      }),
    ]);
    if (result.error) return { data: fallback, unavailable: true };
    // data === null with no error is a genuine "not found" (maybeSingle),
    // not an outage: report it as available so callers can 404 properly.
    return { data: result.data ?? fallback, unavailable: false };
  } catch {
    return { data: fallback, unavailable: true };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface PublicSettings {
  id: string | null;
  company_name: string;
  logo: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string;
  business_hours: string;
  social_media: Record<string, string> | null;
  homepage_hero_title: string;
  homepage_hero_subtitle: string;
  hero_banner: string | null;
  about_text: string;
  footer_text: string;
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
  google_maps_embed: string | null;
  delivery_zones: unknown;
  returns_window_days: number;
  delivery_areas: string;
  // bank_transfer_details / notification_email / telegram_chat_id are
  // private: never part of public settings (see settings-columns.ts).
  /** True when these are static fallbacks because Supabase is unavailable. */
  isFallback: boolean;
}

export const FALLBACK_SETTINGS: PublicSettings = {
  id: null,
  company_name: "Mekfidel Communication Ltd",
  logo: null,
  phone: null,
  whatsapp: null,
  email: null,
  address: "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos",
  business_hours: "Mon - Sat: 8AM - 6PM",
  social_media: null,
  homepage_hero_title: "Phone Repair Tools, Screens & Spare Parts",
  homepage_hero_subtitle:
    "Quality replacement screens, repair tools and spare parts for technicians and phone owners across Nigeria.",
  hero_banner: null,
  about_text:
    "Mekfidel Communication Ltd supplies phone repair tools, replacement screens and spare parts from Alaba International Market, Lagos. Contact our team for help identifying the right part for your phone model and confirming availability before you order.",
  footer_text: "Phone repair tools, screens and spare parts in Nigeria.",
  seo_title: "Mekfidel — Phone Repair Tools, Screens & Spare Parts",
  seo_description:
    "Phone repair tools, replacement screens and spare parts in Nigeria. Check screen compatibility, browse the catalogue, and order with delivery nationwide.",
  seo_keywords:
    "Mekfidel, phone screens Nigeria, phone repair tools, spare parts, Alaba International Market",
  google_maps_embed: null,
  delivery_zones: [],
  returns_window_days: 7,
  delivery_areas: "Lagos and nationwide delivery across Nigeria",
  isFallback: true,
};

type SettingsRow = Partial<Record<keyof PublicSettings, unknown>> & {
  id?: string | null;
};

/** Merge a settings row over fallbacks; placeholder numbers become null. */
export function mergeSettings(
  row: SettingsRow | null | undefined,
): PublicSettings {
  if (!row) return { ...FALLBACK_SETTINGS };
  const text = (value: unknown, fallback: string) =>
    typeof value === "string" && value.trim() ? value : fallback;
  const nullableText = (value: unknown) =>
    typeof value === "string" && value.trim() ? value : null;
  const phone = normalizePhoneDigits(row.phone);
  const whatsapp = normalizePhoneDigits(row.whatsapp);
  const returnsWindow = Number(row.returns_window_days);
  return {
    id: typeof row.id === "string" ? row.id : null,
    company_name: text(row.company_name, FALLBACK_SETTINGS.company_name),
    logo: nullableText(row.logo),
    phone: phone ? `+${phone}` : null,
    whatsapp,
    email: nullableText(row.email),
    address: text(row.address, FALLBACK_SETTINGS.address),
    business_hours: text(row.business_hours, FALLBACK_SETTINGS.business_hours),
    social_media:
      row.social_media && typeof row.social_media === "object"
        ? (row.social_media as Record<string, string>)
        : null,
    homepage_hero_title: text(
      row.homepage_hero_title,
      FALLBACK_SETTINGS.homepage_hero_title,
    ),
    homepage_hero_subtitle: text(
      row.homepage_hero_subtitle,
      FALLBACK_SETTINGS.homepage_hero_subtitle,
    ),
    hero_banner: nullableText(row.hero_banner),
    about_text: text(row.about_text, FALLBACK_SETTINGS.about_text),
    footer_text: text(row.footer_text, FALLBACK_SETTINGS.footer_text),
    seo_title: text(row.seo_title, FALLBACK_SETTINGS.seo_title),
    seo_description: text(
      row.seo_description,
      FALLBACK_SETTINGS.seo_description,
    ),
    seo_keywords: text(row.seo_keywords, FALLBACK_SETTINGS.seo_keywords),
    google_maps_embed: nullableText(row.google_maps_embed),
    delivery_zones: row.delivery_zones ?? [],
    returns_window_days:
      Number.isFinite(returnsWindow) && returnsWindow > 0
        ? Math.floor(returnsWindow)
        : FALLBACK_SETTINGS.returns_window_days,
    delivery_areas: text(row.delivery_areas, FALLBACK_SETTINGS.delivery_areas),
    isFallback: false,
  };
}

/** Business settings for public pages. Never throws. */
export const publicSettings = cache(async (): Promise<PublicSettings> => {
  if (!isSupabaseConfigured()) return { ...FALLBACK_SETTINGS };
  const { data, unavailable } = await safePublicQuery(
    publicClient().from("settings").select(PUBLIC_SETTINGS_SELECT).single(),
    null,
  );
  if (unavailable || !data) return { ...FALLBACK_SETTINGS };
  return mergeSettings(data as SettingsRow);
});
