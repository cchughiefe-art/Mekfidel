/**
 * Settings columns that are safe to expose to anonymous/authenticated
 * browser clients. Private columns (bank_transfer_details,
 * notification_email, telegram_chat_id) are deliberately absent: they are
 * readable only through the service role (order response for bank details,
 * GET/PATCH /api/admin/private-settings for admins). The migration
 * 20261230000000_fix_all_audit.sql enforces the same list with column
 * grants, so keep the two in sync.
 */
export const PUBLIC_SETTINGS_COLUMNS = [
  "id",
  "company_name",
  "logo",
  "phone",
  "whatsapp",
  "email",
  "address",
  "business_hours",
  "social_media",
  "homepage_hero_title",
  "homepage_hero_subtitle",
  "hero_banner",
  "about_text",
  "footer_text",
  "seo_title",
  "seo_description",
  "seo_keywords",
  "google_maps_embed",
  "delivery_zones",
  "returns_window_days",
  "delivery_areas",
  "updated_at",
] as const;

export const PUBLIC_SETTINGS_SELECT =
  "id,company_name,logo,phone,whatsapp,email,address,business_hours,social_media,homepage_hero_title,homepage_hero_subtitle,hero_banner,about_text,footer_text,seo_title,seo_description,seo_keywords,google_maps_embed,delivery_zones,returns_window_days,delivery_areas,updated_at" as const;

export const PRIVATE_SETTINGS_COLUMNS = [
  "bank_transfer_details",
  "notification_email",
  "telegram_chat_id",
] as const;

/** Shape returned by public settings queries (browser + server). */
export interface PublicSettingsRow {
  id: string;
  company_name: string | null;
  logo: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  business_hours: string | null;
  social_media: Record<string, string> | null;
  homepage_hero_title: string | null;
  homepage_hero_subtitle: string | null;
  hero_banner: string | null;
  about_text: string | null;
  footer_text: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  google_maps_embed: string | null;
  delivery_zones: unknown;
  returns_window_days: number | null;
  delivery_areas: string | null;
  updated_at: string | null;
}
