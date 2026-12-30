import type { NextConfig } from "next";

/**
 * Content-Security-Policy is shipped REPORT-ONLY first: violations are
 * reported by browsers but nothing is blocked, so CMS content (Google Maps
 * embeds, Supabase images, WhatsApp links) cannot break silently.
 * Promotion path: watch reports for ~2 weeks, fix any legitimate sources,
 * then rename the header to "Content-Security-Policy". See
 * docs/ERROR-TRACKING.md for the checklist. 'unsafe-inline' is required by
 * Next.js inline bootstrap scripts/styles without a nonce setup; tightening
 * that needs the proxy-nonce approach from the Next CSP guide.
 */
const supabaseHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
      : null;
  } catch {
    return null;
  }
})();

const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  // CMS images live on the project's Supabase storage; data:/blob: cover
  // inline SVG icons and client-side image previews.
  `img-src 'self' data: blob: https://${supabaseHost || "*.supabase.co"} https://*.supabase.in`,
  "font-src 'self' data:",
  // Supabase REST/realtime + optional Sentry envelope reporting.
  `connect-src 'self' https://${supabaseHost || "*.supabase.co"} wss://*.supabase.co https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io`,
  // Google Maps embed on the contact/home pages.
  "frame-src https://www.google.com https://maps.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://wa.me",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    // Pin the optimizer to this project's Supabase host when it is known
    // from the environment; otherwise fall back to any Supabase project so
    // local/unconfigured builds still work.
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost }]
      : [
          { protocol: "https", hostname: "*.supabase.co" },
          { protocol: "https", hostname: "*.supabase.in" },
        ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
  redirects: async () => [
    // Checkout lives on the cart page; /checkout is a common guess/bookmark.
    { source: "/checkout", destination: "/cart", permanent: false },
  ],
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=(), payment=()",
        },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ],
    },
  ],
};

export default nextConfig;
