import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { publicClient, publicSettings, safePublicQuery, siteUrl } from "@/lib/supabase/public";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import type { Product } from "@/types";
import { whatsappLink } from "@/lib/site/contact";
import Detail from "./detail-client";
const load = cache(async (slug: string) => {
  const { data, unavailable } = await safePublicQuery<Product | null>(
    publicClient()
      .from("products")
      .select("*")
      .eq("slug", slug)
      .eq("is_active", true)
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
      title: "Product",
      description:
        "Phone repair tools, replacement screens and spare parts from Mekfidel Communication Ltd.",
    };
  const title = row.seo_title || row.name;
  const description = row.seo_description || row.description;
  return {
    title,
    description: description || undefined,
    alternates: {
      canonical: `${siteUrl}/products/${encodeURIComponent(slug)}`,
    },
    openGraph: {
      type: "website",
      title,
      description: description || undefined,
      images: row.images || [],
      url: `${siteUrl}/products/${encodeURIComponent(slug)}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || undefined,
      images: row.images || [],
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
  if (!row && unavailable) {
    const settings = await publicSettings();
    return (
      <section className="container-custom py-16">
        <CatalogueUnavailable
          whatsappHref={whatsappLink(
            settings.whatsapp,
            "Hello Mekfidel, I want to order a part from your website.",
          )}
        />
      </section>
    );
  }
  if (!row) notFound();
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: row.name,
    ...(row.description ? { description: row.description } : {}),
    ...(row.images?.length ? { image: row.images } : {}),
    ...(row.sku ? { sku: row.sku } : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "NGN",
      price: row.price,
      availability:
        row.availability === "in_stock" && row.stock > 0
          ? "https://schema.org/InStock"
          : row.availability === "pre_order"
            ? "https://schema.org/PreOrder"
            : "https://schema.org/OutOfStock",
      url: `${siteUrl}/products/${encodeURIComponent(slug)}`,
    },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productLd).replace(/</g, "\\u003c"),
        }}
      />
      <Detail initialProduct={row} />
    </>
  );
}
