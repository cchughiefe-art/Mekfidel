import type { MetadataRoute } from "next";
import {
  isSupabaseConfigured,
  publicClient,
  safePublicQuery,
} from "@/lib/supabase/public";

// Cached (ISR) instead of force-dynamic: crawlers get a fast sitemap and
// Supabase is not queried on every fetch.
export const revalidate = 3600;

// Honest lastModified for static routes: the date their copy last changed,
// not the request time. Bump when static page copy changes materially.
const STATIC_LAST_MODIFIED = new Date("2026-12-30T00:00:00.000Z");
const MAX_DYNAMIC_URLS = 5000;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://mekfidel.vercel.app";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/products`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/phone-screen-compatibility`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/services`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/about`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/blog`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/faq`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/privacy`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/return-policy`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
  ];

  // Dynamic product/blog pages. When Supabase is paused/unreachable the
  // sitemap still serves the static routes instead of failing or hanging.
  // Queries are bounded so the sitemap cannot grow without limit.
  if (!isSupabaseConfigured()) return staticRoutes;
  try {
    const supabase = publicClient();

    const { data: products } = await safePublicQuery(
      supabase
        .from("products")
        .select("slug, updated_at")
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(MAX_DYNAMIC_URLS),
      [],
    );

    const productRoutes = (products || []).map((product) => ({
      url: `${baseUrl}/products/${product.slug}`,
      lastModified: product.updated_at
        ? new Date(product.updated_at)
        : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

    const { data: posts } = await safePublicQuery(
      supabase
        .from("blog_posts")
        .select("slug, updated_at")
        .eq("is_published", true)
        .order("updated_at", { ascending: false })
        .limit(MAX_DYNAMIC_URLS),
      [],
    );

    const blogRoutes = (posts || []).map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updated_at ? new Date(post.updated_at) : undefined,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));

    return [...staticRoutes, ...productRoutes, ...blogRoutes];
  } catch {
    return staticRoutes;
  }
}
