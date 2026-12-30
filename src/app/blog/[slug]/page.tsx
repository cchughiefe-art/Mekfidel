import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { publicClient, safePublicQuery, siteUrl } from "@/lib/supabase/public";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import {
  DEFAULT_OG_IMAGE,
  breadcrumbLd,
  humaniseSlug,
  jsonLdScript,
  withBrandSuffix,
} from "@/lib/site/seo";
import type { DatabaseRow } from "@/types/database";
import Detail from "./detail-client";

export const revalidate = 300;

const load = cache(async (slug: string) => {
  const { data, unavailable } = await safePublicQuery<DatabaseRow<"blog_posts"> | null>(
    publicClient()
      .from("blog_posts")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle(),
    null,
  );
  return { row: data, unavailable };
});
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { row } = await load(slug);
  if (!row)
    return {
      title: "Article",
      description: "Guides and updates from Mekfidel Communication Ltd.",
    };
  const title = row.seo_title || row.title;
  const description = row.seo_description || row.excerpt;
  const url = `${siteUrl}/blog/${encodeURIComponent(slug)}`;
  const image = row.image || DEFAULT_OG_IMAGE;
  return {
    // Absolute title so the brand suffix is present exactly once, however
    // the CMS title was entered.
    title: { absolute: withBrandSuffix(title) },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      images: [{ url: image, width: 1200, height: 630, alt: row.title }],
      ...(row.author ? { authors: [row.author] } : {}),
      ...(row.published_at ? { publishedTime: row.published_at } : {}),
      ...(row.updated_at ? { modifiedTime: row.updated_at } : {}),
      ...(row.category ? { section: humaniseSlug(row.category) } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { row, unavailable } = await load(slug);
  if (!row && unavailable)
    return (
      <section className="container-custom py-16">
        <CatalogueUnavailable
          title="Article temporarily unavailable"
          message="Our blog is having a technical issue. Please check back shortly."
        />
      </section>
    );
  if (!row) notFound();
  const url = `${siteUrl}/blog/${encodeURIComponent(slug)}`;
  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: row.title,
    ...(row.excerpt ? { description: row.excerpt } : {}),
    image: [row.image || `${siteUrl}${DEFAULT_OG_IMAGE}`],
    ...(row.author
      ? { author: { "@type": "Person", name: row.author } }
      : { author: { "@type": "Organization", name: "Mekfidel Communication Ltd" } }),
    publisher: {
      "@type": "Organization",
      name: "Mekfidel Communication Ltd",
      url: siteUrl,
    },
    ...(row.published_at ? { datePublished: row.published_at } : {}),
    ...(row.updated_at ? { dateModified: row.updated_at } : {}),
    ...(row.category ? { articleSection: humaniseSlug(row.category) } : {}),
    mainEntityOfPage: url,
  };
  const breadcrumbs = breadcrumbLd(siteUrl, [
    { name: "Home", path: "/" },
    { name: "Blog", path: "/blog" },
    { name: row.title, path: `/blog/${encodeURIComponent(slug)}` },
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(articleLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbs) }}
      />
      <Detail initialPost={row} />
    </>
  );
}
