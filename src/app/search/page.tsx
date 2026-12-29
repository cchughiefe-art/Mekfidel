"use client";
import { searchTerm } from "@/lib/utils/safe-content";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { ProductCard } from "@/components/ui/product-card";
import { Spinner } from "@/components/ui/spinner";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import { useCart } from "@/providers/cart-provider";
import { useSettings } from "@/hooks/use-supabase-query";
import { whatsappLink } from "@/lib/site/contact";
import { formatPrice } from "@/lib/utils/format";
import { ArrowRight, FileText, PackageSearch, Search } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import type { Product } from "@/types";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2";

function SearchEmpty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-[2rem] border-2 border-dashed border-stone-200 bg-white/70 px-6 py-16 text-center sm:py-20">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary-50 ring-1 ring-primary-100">
        <PackageSearch className="h-9 w-9 text-primary-700" aria-hidden="true" />
      </div>
      <h2 className="font-display text-2xl font-bold tracking-tight text-ink-950">
        {title}
      </h2>
      <p className="mt-2 max-w-sm leading-relaxed text-stone-500">
        {description}
      </p>
      <Link
        href="/products"
        className={`mt-7 inline-flex items-center gap-2 rounded-2xl bg-ink-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-primary-700 ${focusRing}`}
      >
        Browse all products
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

function SearchContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q") || "";
  const supabase = createClient();
  const { addItem } = useCart();
  const { data: settings } = useSettings();

  const {
    data: results,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["search", query],
    queryFn: async () => {
      const [productsRes, postsRes] = await Promise.all([
        supabase
          .from("products")
          .select(`*, category:categories(*), brand:brands(*)`)
          .eq("is_active", true)
          .or(
            `name.ilike.%${searchTerm(query)}%,description.ilike.%${searchTerm(query)}%,sku.ilike.%${searchTerm(query)}%`,
          ),
        supabase
          .from("blog_posts")
          .select("*")
          .eq("is_published", true)
          .or(
            `title.ilike.%${searchTerm(query)}%,excerpt.ilike.%${searchTerm(query)}%`,
          ),
      ]);

      if (productsRes.error || postsRes.error)
        throw new Error("Search could not be loaded. Please try again.");
      return {
        products: (productsRes.data || []) as Product[],
        posts: postsRes.data || [],
      };
    },
    enabled: query.length >= 2,
  });

  const handleAddToCart = (product: Product) => {
    if (
      product.availability === "out_of_stock" ||
      (product.availability !== "pre_order" && product.stock === 0)
    ) {
      toast.error("Out of stock");
      return;
    }
    addItem(product);
    toast.success(`${product.name} added to cart`);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F4]">
      <div className="bg-ink-950 text-white">
        <div className="container-custom py-10 sm:py-14">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-accent-400">
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Search Results
          </h1>
          <p className="mt-3 max-w-xl leading-relaxed text-white/70">
            {query
              ? `Showing results for "${searchTerm(query)}"`
              : "Enter a search term to find products"}
          </p>
        </div>
      </div>

      <div className="container-custom py-6 sm:py-10">
        {!query ? (
          <SearchEmpty
            title="Search for something"
            description="Try searching for a product or blog post."
          />
        ) : query.length < 2 ? (
          <SearchEmpty
            title="Keep typing"
            description="Enter at least two characters so we can search the catalogue for you."
          />
        ) : error ? (
          <CatalogueUnavailable
            title="Search temporarily unavailable"
            onRetry={() => void refetch()}
          />
        ) : isLoading ? (
          <div
            role="status"
            aria-label="Searching"
            className="flex flex-col items-center gap-4 py-20"
          >
            <Spinner size="lg" />
            <p className="text-sm font-medium text-stone-500">
              Searching for &ldquo;{searchTerm(query)}&rdquo;&hellip;
            </p>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Products */}
            {results?.products && results.products.length > 0 && (
              <section aria-labelledby="search-products-heading">
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <h2
                    id="search-products-heading"
                    className="font-display text-2xl font-bold tracking-tight text-ink-950"
                  >
                    Products
                  </h2>
                  <span className="rounded-full bg-primary-50 px-3 py-1 text-sm font-bold text-primary-800 ring-1 ring-primary-100">
                    {results.products.length} found
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
                  {results.products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onAddToCart={handleAddToCart}
                      whatsappHref={whatsappLink(
                        settings?.whatsapp,
                        `Hello Mekfidel, I want to order: ${product.name} (${formatPrice(product.price)}). Please confirm availability and delivery.`,
                      )}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Blog Posts */}
            {results?.posts && results.posts.length > 0 && (
              <section aria-labelledby="search-posts-heading">
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <h2
                    id="search-posts-heading"
                    className="font-display text-2xl font-bold tracking-tight text-ink-950"
                  >
                    Blog Posts
                  </h2>
                  <span className="rounded-full bg-primary-50 px-3 py-1 text-sm font-bold text-primary-800 ring-1 ring-primary-100">
                    {results.posts.length} found
                  </span>
                </div>
                <div className="space-y-4">
                  {results.posts.map((post) => (
                    <a
                      key={post.id}
                      href={`/blog/${post.slug}`}
                      className={`group flex items-start gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ink-950/5 transition hover:-translate-y-0.5 hover:shadow-md sm:p-6 ${focusRing}`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display text-lg font-bold tracking-tight text-ink-950 transition-colors group-hover:text-primary-700">
                          {post.title}
                        </span>
                        {post.excerpt && (
                          <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-stone-500">
                            {post.excerpt}
                          </span>
                        )}
                      </span>
                      <ArrowRight
                        className="ml-auto mt-1 h-5 w-5 shrink-0 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-primary-600"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {results &&
              results.products.length === 0 &&
              results.posts.length === 0 && (
                <SearchEmpty
                  title="No results found"
                  description={`We couldn't find anything for "${searchTerm(query)}". Try a different search term, or browse the full catalogue.`}
                />
              )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-label="Loading search"
          className="flex min-h-[50vh] flex-col items-center justify-center gap-4 bg-[#F6F7F4] py-20"
        >
          <Spinner size="lg" />
          <p className="text-sm font-medium text-stone-500">Loading...</p>
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
