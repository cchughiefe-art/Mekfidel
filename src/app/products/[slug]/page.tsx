import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { publicClient, publicSettings, safePublicQuery, siteUrl } from "@/lib/supabase/public";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import type { Product } from "@/types";
import { whatsappLink } from "@/lib/site/contact";
import {
  DEFAULT_OG_IMAGE,
  breadcrumbLd,
  jsonLdScript,
  withBrandSuffix,
} from "@/lib/site/seo";
import Detail from "./detail-client";

export const revalidate = 300;

const load = cache(async (slug: string) => {
  const { data, unavailable } = await safePublicQuery<Product | null>(
    publicClient()
      .from("products")
      .select("*, category:categories(name, slug), brand:brands(name)")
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
  const url = `${siteUrl}/products/${encodeURIComponent(slug)}`;
  const images = row.images?.length ? row.images : [DEFAULT_OG_IMAGE];
  return {
    title: { absolute: withBrandSuffix(title) },
    description: description || undefined,
    alternates: { canonical: url },
    openGraph: {
      // Next's Metadata type has no "product" OG type, and emitting a
      // second og:type via `other` would duplicate the tag; Product
      // JSON-LD below carries the rich-result data, price meta is in
      // `other`.
      type: "website",
      title,
      description: description || undefined,
      images,
      url,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || undefined,
      images,
    },
    other: {
      "product:price:amount": String(row.price),
      "product:price:currency": "NGN",
      ...(row.brand?.name ? { "product:brand": row.brand.name } : {}),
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
  const settings = await publicSettings();
  const url = `${siteUrl}/products/${encodeURIComponent(slug)}`;
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: row.name,
    ...(row.description ? { description: row.description } : {}),
    image: row.images?.length ? row.images : [`${siteUrl}${DEFAULT_OG_IMAGE}`],
    ...(row.sku ? { sku: row.sku } : {}),
    ...(row.brand?.name
      ? { brand: { "@type": "Brand", name: row.brand.name } }
      : {}),
    ...(row.category?.name ? { category: row.category.name } : {}),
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
      url,
      seller: {
        "@type": "Organization",
        name: settings.company_name || "Mekfidel Communication Ltd",
      },
      // Delivery fee is confirmed per order (size/quantity/location), so
      // no fixed shipping rate is claimed here.
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingDestination: {
          "@type": "DefinedRegion",
          addressCountry: "NG",
        },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            minValue: 0,
            maxValue: 2,
            unitCode: "DAY",
          },
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "NG",
        returnPolicyCategory:
          "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: settings.returns_window_days || 7,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnShippingFees",
      },
    },
  };
  const breadcrumbs = breadcrumbLd(siteUrl, [
    { name: "Home", path: "/" },
    { name: "Products", path: "/products" },
    ...(row.category?.name && row.category?.slug
      ? [
          {
            name: row.category.name,
            path: `/products?category=${row.category.slug}`,
          },
        ]
      : []),
    { name: row.name, path: `/products/${encodeURIComponent(slug)}` },
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(productLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbs) }}
      />
      <Detail initialProduct={row} />
    </>
  );
}
