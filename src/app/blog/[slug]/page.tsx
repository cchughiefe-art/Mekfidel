import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { publicClient, safePublicQuery, siteUrl } from "@/lib/supabase/public";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import type { DatabaseRow } from "@/types/database";
import Detail from "./detail-client";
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
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl}/blog/${encodeURIComponent(slug)}` },
    openGraph: { title, description, images: row.image ? [row.image] : [] },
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
  return <Detail initialPost={row} />;
}
