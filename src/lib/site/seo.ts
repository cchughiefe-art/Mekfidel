/**
 * Pure helpers for SEO structured data and storefront copy.
 * Kept dependency-free so they can be unit-tested without a DOM.
 */

export const POLICY_LAST_UPDATED = "30 December 2026";
export const DEFAULT_OG_IMAGE = "/og-default.png";

/** "screen-repair_tips" -> "Screen Repair Tips"; already-human text is kept. */
export function humaniseSlug(value: string | null | undefined): string {
  if (!value) return "";
  const cleaned = value.trim().replace(/[-_]+/g, " ").replace(/\s+/g, " ");
  if (!cleaned) return "";
  // Only title-case when the value looks like a slug (all lower/upper case);
  // a CMS label that already has mixed case is shown as entered.
  const looksLikeSlug = cleaned === cleaned.toLowerCase() || cleaned === cleaned.toUpperCase();
  if (!looksLikeSlug) return cleaned;
  return cleaned
    .toLowerCase()
    .split(" ")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

/** Append the brand suffix once, however the CMS title was entered. */
export function withBrandSuffix(title: string, brand = "Mekfidel"): string {
  const trimmed = title.trim();
  if (!trimmed) return brand;
  if (trimmed.toLowerCase().includes(brand.toLowerCase())) return trimmed;
  return `${trimmed} | ${brand}`;
}

const DAY_CODES: Record<string, string> = {
  mon: "Mo", monday: "Mo",
  tue: "Tu", tues: "Tu", tuesday: "Tu",
  wed: "We", wednesday: "We",
  thu: "Th", thur: "Th", thurs: "Th", thursday: "Th",
  fri: "Fr", friday: "Fr",
  sat: "Sa", saturday: "Sa",
  sun: "Su", sunday: "Su",
};

function to24Hour(raw: string): string | null {
  const match = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();
  if (minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === "pm" && hour !== 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
  } else if (hour > 23) {
    return null;
  }
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * Parse free-text CMS business hours ("Mon - Sat: 8AM - 6PM") into the
 * schema.org openingHours format ("Mo-Sa 08:00-18:00"). Returns undefined
 * when the text cannot be parsed confidently — invalid hours are worse
 * than none for structured data. Multiple ranges may be separated by ";".
 */
export function parseOpeningHours(
  value: string | null | undefined,
): string[] | undefined {
  if (!value?.trim()) return undefined;
  const results: string[] = [];
  for (const segment of value.split(/[;\n]/)) {
    const text = segment.trim();
    if (!text) continue;
    const match = text.match(
      /^([a-z]+)(?:\s*(?:-|–|to)\s*([a-z]+))?\s*:?\s*(.+?)\s*(?:-|–|to)\s*(.+)$/i,
    );
    if (!match) return undefined;
    const startDay = DAY_CODES[match[1].toLowerCase()];
    const endDay = match[2] ? DAY_CODES[match[2].toLowerCase()] : undefined;
    const opens = to24Hour(match[3]);
    const closes = to24Hour(match[4]);
    if (!startDay || (match[2] && !endDay) || !opens || !closes) {
      return undefined;
    }
    results.push(
      `${endDay ? `${startDay}-${endDay}` : startDay} ${opens}-${closes}`,
    );
  }
  return results.length ? results : undefined;
}

export interface StructuredAddress {
  "@type": "PostalAddress";
  streetAddress: string;
  addressLocality: string;
  addressRegion?: string;
  addressCountry: string;
}

/**
 * Split a free-text CMS address into PostalAddress parts instead of putting
 * the whole string in streetAddress. The shop is in Lagos, Nigeria; the
 * trailing locality/country segments are lifted out when present.
 */
export function structuredAddress(
  address: string | null | undefined,
): StructuredAddress {
  const fallback =
    "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market";
  const parts = (address || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  let locality = "Lagos";
  let region: string | undefined = "Lagos State";
  const streetParts: string[] = [];
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === "nigeria" || lower === "ng") continue;
    if (lower === "lagos" || lower === "lagos state") {
      locality = "Lagos";
      region = "Lagos State";
      continue;
    }
    streetParts.push(part);
  }
  return {
    "@type": "PostalAddress",
    streetAddress: streetParts.join(", ") || fallback,
    addressLocality: locality,
    ...(region ? { addressRegion: region } : {}),
    addressCountry: "NG",
  };
}

/** Normalised key for de-duplicating CMS sections/services by their copy. */
export function copyKey(...values: Array<string | null | undefined>): string {
  return values
    .map((value) => (value || "").trim().toLowerCase().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("::");
}

/** Keep the first occurrence of each key; drop later duplicates. */
export function dedupeBy<T>(items: T[], keyFn: (item: T) => string): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const key = keyFn(item);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    result.push(item);
  }
  return result;
}

export function breadcrumbLd(
  siteUrl: string,
  trail: Array<{ name: string; path: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${siteUrl}${item.path}`,
    })),
  };
}

export function faqLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

/** JSON-LD script body with "<" escaped so CMS copy cannot break out. */
export function jsonLdScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
