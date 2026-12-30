"use client";
import { searchTerm } from "@/lib/utils/safe-content";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { ProductCard } from "@/components/ui/product-card";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/ui/empty-state";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import { useCart } from "@/providers/cart-provider";
import { Search, Smartphone } from "lucide-react";
import toast from "react-hot-toast";
import type { Product } from "@/types";

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const query = searchParams.get("q") || "";
  const [input, setInput] = useState(query);
  const supabase = createClient();
  const { addItem } = useCart();

  const {
    data: results,
    isLoading,
    isFetching,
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
          )
          .limit(24),
        supabase
          .from("blog_posts")
          .select("*")
          .eq("is_published", true)
          .or(
            `title.ilike.%${searchTerm(query)}%,excerpt.ilike.%${searchTerm(query)}%`,
          )
          .limit(12),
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
    <div className="min-h-screen bg-slate-50">
      <div className="border-b border-slate-200/80 bg-white">
        <div className="container-custom py-10">
          <p className="eyebrow mb-3">Search</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Search Results</h1>
          <p className="mt-2 text-slate-600">
            {query
              ? `Showing results for "${searchTerm(query)}"`
              : "Enter a search term to find products"}
          </p>
          <form
            className="relative mt-6 max-w-xl"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const term = input.trim();
              router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
            }}
          >
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <label className="sr-only" htmlFor="site-search-input">
              Search products and articles
            </label>
            <input
              id="site-search-input"
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Search screens, tools, parts…"
              className="input-field pl-12 pr-28"
            />
            <button
              type="submit"
              className="btn-primary absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-2"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="container-custom py-8">
        {!query ? (
          <EmptyState
            icon={<Search className="w-10 h-10" />}
            title="Search for something"
            description="Try searching for a product or blog post."
          />
        ) : isLoading || (isFetching && !results) ? (
          <div className="flex min-h-[320px] items-center justify-center" aria-busy="true">
            <Spinner size="lg" />
            <span className="sr-only">Searching…</span>
          </div>
        ) : error ? (
          <CatalogueUnavailable title="Search temporarily unavailable" onRetry={() => void refetch()} />
        ) : query.length < 2 ? (
          <EmptyState
            icon={<Search className="w-10 h-10" />}
            title="Type at least 2 characters"
            description="Search by product name, SKU, or article title."
          />
        ) : (
          <div className="space-y-12">
            {/* Products */}
            {results?.products && results.products.length > 0 && (
              <div>
                <h2 className="mb-6 text-xl font-bold tracking-tight text-slate-900">
                  Products ({results.products.length})
                </h2>
                <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
                  {results.products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onAddToCart={handleAddToCart}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Blog Posts */}
            {results?.posts && results.posts.length > 0 && (
              <div>
                <h2 className="mb-6 text-xl font-bold tracking-tight text-slate-900">
                  Blog Posts ({results.posts.length})
                </h2>
                <div className="space-y-4">
                  {results.posts.map((post) => (
                    <a
                      key={post.id}
                      href={`/blog/${post.slug}`}
                      className="card card-hover block p-6"
                    >
                      <h3 className="font-bold text-slate-900 transition-colors hover:text-blue-700">
                        {post.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {post.excerpt}
                      </p>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {results &&
              !isFetching &&
              results.products.length === 0 &&
              results.posts.length === 0 && (
                <EmptyState
                  icon={<Smartphone className="w-10 h-10" />}
                  title="No results found"
                  description={`We couldn't find anything for "${searchTerm(query)}". Try a different search term.`}
                />
              )}
          </div>
        )}
      </div>
    </div>
  );
}

function SearchKeyed() {
  const searchParams = useSearchParams();
  // Remount when the query changes so the page's own search input
  // initialises from the URL without an effect syncing state.
  return <SearchContent key={searchParams.get("q") || ""} />;
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="container-custom min-h-[320px] py-8" aria-busy="true"><span className="sr-only">Loading search…</span></div>}>
      <SearchKeyed />
    </Suspense>
  );
}
