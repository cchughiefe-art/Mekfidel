import { publicSettings, siteUrl } from "@/lib/supabase/public";
import {
  DEFAULT_OG_IMAGE,
  jsonLdScript,
  parseOpeningHours,
  structuredAddress,
} from "@/lib/site/seo";
import { displayPhone } from "@/lib/site/contact";
import { safeUrl } from "@/lib/utils/safe-content";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { THEME_COLORS, themeInitScript } from "@/lib/theme";

// No force-dynamic: public pages opt into ISR with `revalidate = 300`
// individually, so the storefront can be cached while admin/auth (which
// read cookies) stay dynamic. Settings still fall back gracefully when
// Supabase is unavailable (see publicSettings).

// Only the weights the UI actually uses (400/500/600/700).
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

// Native controls/scrollbars follow the resolved theme; browser chrome
// matches the page in each scheme (the toggle re-stamps theme-color when
// a manual choice overrides the OS scheme).
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await publicSettings();
  const title =
    settings.seo_title ||
    settings.company_name ||
    "Mekfidel — Phone Repair Tools & Screens";
  const description =
    settings.seo_description ||
    "Phone repair tools, replacement screens and spare parts in Nigeria.";
  const ogImage = settings.hero_banner || settings.logo || DEFAULT_OG_IMAGE;
  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: "%s | Mekfidel" },
    description,
    keywords: (settings.seo_keywords || "")
      .split(",")
      .map((word: string) => word.trim())
      .filter(Boolean),
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "en_NG",
      siteName: settings.company_name,
      title,
      description,
      url: siteUrl,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await publicSettings();
  const openingHours = parseOpeningHours(settings.business_hours);
  const sameAs = Object.values(settings.social_media || {})
    .map((url) => safeUrl(url, ""))
    .filter((url) => /^https:\/\//i.test(url));
  const phone = displayPhone(settings.phone);
  const localBusiness = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: settings.company_name || "Mekfidel Communication Ltd",
    url: siteUrl,
    ...(settings.logo ? { logo: settings.logo, image: settings.logo } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(settings.email ? { email: settings.email } : {}),
    address: structuredAddress(settings.address),
    ...(openingHours ? { openingHours } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
  const webSite = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: settings.company_name || "Mekfidel Communication Ltd",
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
  return (
    // suppressHydrationWarning: the inline script below stamps the
    // resolved theme (class/data-*/color-scheme) on <html> before first
    // paint, which intentionally differs from the server markup.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={inter.className}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(localBusiness) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(webSite) }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
