"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchTerm } from "@/lib/utils/safe-content";
import { createClient } from "@/lib/supabase/client";
import { ProductCard } from "@/components/ui/product-card";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import { useCart } from "@/providers/cart-provider";
import { useSettings } from "@/hooks/use-supabase-query";
import { whatsappLink } from "@/lib/site/contact";
import { formatPrice } from "@/lib/utils/format";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  PackageSearch,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Product, Category, Brand } from "@/types";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2";

export default function ProductsClient() {
  const params = useSearchParams();
  return <ProductsCatalog key={params.toString()} />;
}

function ProductsCatalog() {
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { addItem } = useCart();
  const { data: settings } = useSettings();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get("category") || "",
  );
  const [page, setPage] = useState(1);
  const pageSize = 24;
  const [selectedBrand, setSelectedBrand] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [showFilters, setShowFilters] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (queryError1) throw queryError1;
      return data as Category[];
    },
  });

  const { data: brands } = useQuery({
    queryKey: ["brands"],
    queryFn: async () => {
      const { data, error: queryError2 } = await supabase
        .from("brands")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (queryError2) throw queryError2;
      return data as Brand[];
    },
  });

  const {
    data: products,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      "products",
      selectedCategory,
      selectedBrand,
      sortBy,
      searchQuery,
      page,
    ],
    enabled: !selectedCategory || Boolean(categories),
    queryFn: async () => {
      let query = supabase
        .from("products")
        .select(
          `
          *,
          category:categories(*),
          brand:brands(*)
        `,
        )
        .eq("is_active", true);

      if (selectedCategory) {
        const category = categories?.find(
          (category) =>
            category.id === selectedCategory ||
            category.slug === selectedCategory,
        );
        if (!category) return [];
        query = query.eq("category_id", category.id);
      }
      if (selectedBrand) {
        query = query.eq("brand_id", selectedBrand);
      }
      if (searchQuery) {
        query = query.ilike("name", `%${searchTerm(searchQuery)}%`);
      }

      switch (sortBy) {
        case "price_asc":
          query = query.order("price", { ascending: true });
          break;
        case "price_desc":
          query = query.order("price", { ascending: false });
          break;
        case "name":
          query = query.order("name", { ascending: true });
          break;
        default:
          query = query.order("created_at", { ascending: false });
      }

      const { data, error } = await query
        .order("id")
        .range((page - 1) * pageSize, page * pageSize - 1);
      if (error) throw error;
      return data as Product[];
    },
  });

  const handleAddToCart = (product: Product) => {
    if (
      product.availability === "out_of_stock" ||
      (product.availability !== "pre_order" && product.stock === 0)
    ) {
      toast.error(`${product.name} is out of stock`);
      return;
    }
    addItem(product);
    toast.success(`${product.name} added to cart`);
  };

  const clearFilters = () => {
    setPage(1);
    setSelectedCategory("");
    setSelectedBrand("");
    setSearchQuery("");
    setSortBy("newest");
  };

  const hasActiveFilters =
    selectedCategory || selectedBrand || searchQuery || sortBy !== "newest";
  const activeFilterCount =
    (selectedCategory ? 1 : 0) +
    (selectedBrand ? 1 : 0) +
    (searchQuery ? 1 : 0);
  const selectedCategoryName = categories?.find(
    (cat) => cat.id === selectedCategory || cat.slug === selectedCategory,
  )?.name;
  const selectedBrandName = brands?.find(
    (brand) => brand.id === selectedBrand,
  )?.name;

  return (
    <div className="min-h-screen bg-[#F6F7F4]">
      {/* Header */}
      <div className="bg-ink-950 text-white">
        <div className="container-custom py-10 sm:py-14">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent-400">
            Mekfidel catalogue
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Products
          </h1>
          <p className="mt-3 max-w-xl leading-relaxed text-white/70">
            Browse repair tools, replacement screens, and spare parts.
            Availability, delivery and payment are confirmed with you before
            you pay.
          </p>
        </div>
      </div>

      <div className="container-custom py-6 sm:py-10">
        {/* Search & Filter Bar */}
        <div className="mb-5 flex flex-col gap-3 rounded-3xl bg-white p-3 shadow-sm ring-1 ring-ink-950/5 sm:flex-row sm:items-center sm:p-4">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              aria-label="Search products"
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search products..."
              className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-3 pl-12 pr-11 text-ink-950 placeholder:text-stone-400 transition focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/30"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-ink-950 ${focusRing}`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <label className="sr-only" htmlFor="product-sort">
              Sort products
            </label>
            <select
              id="product-sort"
              value={sortBy}
              aria-label="Sort products"
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="flex-1 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-ink-950 transition focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-600/30 sm:flex-none"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name</option>
            </select>
            <button
              type="button"
              aria-label="Toggle product filters"
              aria-expanded={showFilters}
              onClick={() => setShowFilters(!showFilters)}
              className={`relative inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ring-1 transition ${focusRing} ${
                showFilters
                  ? "bg-ink-950 text-white ring-ink-950"
                  : "bg-white text-ink-950 ring-stone-200 hover:ring-primary-500"
              }`}
            >
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-400 px-1 text-[11px] font-bold text-ink-950">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-stone-400">
              Showing
            </span>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("");
                  setPage(1);
                }}
                aria-label={`Remove category filter ${selectedCategoryName ?? ""}`}
                className={`inline-flex items-center gap-1.5 rounded-full bg-ink-950 py-1.5 pl-3.5 pr-2.5 text-sm font-semibold text-white transition hover:bg-ink-800 ${focusRing}`}
              >
                {selectedCategoryName ?? "Category"}
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {selectedBrand && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand("");
                  setPage(1);
                }}
                aria-label={`Remove brand filter ${selectedBrandName ?? ""}`}
                className={`inline-flex items-center gap-1.5 rounded-full bg-ink-950 py-1.5 pl-3.5 pr-2.5 text-sm font-semibold text-white transition hover:bg-ink-800 ${focusRing}`}
              >
                {selectedBrandName ?? "Brand"}
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                aria-label={`Remove search filter ${searchQuery}`}
                className={`inline-flex items-center gap-1.5 rounded-full bg-primary-50 py-1.5 pl-3.5 pr-2.5 text-sm font-semibold text-primary-800 ring-1 ring-primary-200 transition hover:bg-primary-100 ${focusRing}`}
              >
                &ldquo;{searchQuery}&rdquo;
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={clearFilters}
              className={`rounded-full px-3 py-1.5 text-sm font-bold text-primary-700 underline-offset-4 transition hover:underline ${focusRing}`}
            >
              Clear Filters
            </button>
          </div>
        )}

        <div className="flex flex-col gap-6 md:flex-row lg:gap-8">
          {/* Filters Sidebar */}
          {showFilters && (
            <aside
              aria-label="Product filters"
              className="h-fit w-full shrink-0 space-y-7 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ink-950/5 md:sticky md:top-24 md:w-64"
            >
              <div>
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-ink-950">
                  Category
                </h2>
                <div className="mt-3 space-y-1.5">
                  {categories?.map((cat) => {
                    const selected =
                      selectedCategory === cat.id ||
                      selectedCategory === cat.slug;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => (
                          setSelectedCategory(
                            selectedCategory === cat.id ? "" : cat.id,
                          ),
                          setPage(1)
                        )}
                        className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-sm transition ${focusRing} ${
                          selected
                            ? "bg-ink-950 font-bold text-white"
                            : "font-medium text-stone-600 hover:bg-primary-50 hover:text-ink-950"
                        }`}
                      >
                        {cat.name}
                        {selected && (
                          <Check
                            className="h-4 w-4 shrink-0 text-accent-400"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                  {categories && categories.length === 0 && (
                    <p className="px-1 text-sm text-stone-400">
                      No categories yet.
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-stone-100 pt-6">
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-ink-950">
                  Brand
                </h2>
                <div className="mt-3 space-y-1.5">
                  {brands?.map((brand) => {
                    const selected = selectedBrand === brand.id;
                    return (
                      <button
                        key={brand.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => (
                          setSelectedBrand(
                            selectedBrand === brand.id ? "" : brand.id,
                          ),
                          setPage(1)
                        )}
                        className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-sm transition ${focusRing} ${
                          selected
                            ? "bg-ink-950 font-bold text-white"
                            : "font-medium text-stone-600 hover:bg-primary-50 hover:text-ink-950"
                        }`}
                      >
                        {brand.name}
                        {selected && (
                          <Check
                            className="h-4 w-4 shrink-0 text-accent-400"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                  {brands && brands.length === 0 && (
                    <p className="px-1 text-sm text-stone-400">
                      No brands yet.
                    </p>
                  )}
                </div>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={`inline-flex items-center gap-1.5 rounded-full text-sm font-bold text-primary-700 underline-offset-4 transition hover:underline ${focusRing}`}
                >
                  <X className="h-4 w-4" aria-hidden="true" /> Clear Filters
                </button>
              )}
            </aside>
          )}

          {/* Products Grid */}
          <div className="min-w-0 flex-1">
            {isLoading ? (
              <div
                role="status"
                aria-label="Loading products"
                className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 xl:grid-cols-4"
              >
                {Array.from({ length: 8 }).map((_, index) => (
                  <div
                    key={index}
                    aria-hidden="true"
                    className="animate-pulse overflow-hidden rounded-3xl bg-white ring-1 ring-ink-950/5"
                  >
                    <div className="aspect-square bg-stone-100" />
                    <div className="space-y-3 p-4">
                      <div className="h-3 w-1/3 rounded-full bg-stone-100" />
                      <div className="h-4 w-full rounded-full bg-stone-100" />
                      <div className="h-4 w-2/3 rounded-full bg-stone-100" />
                      <div className="h-10 w-full rounded-2xl bg-stone-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <CatalogueUnavailable onRetry={() => void refetch()} />
            ) : !products || products.length === 0 ? (
              <div className="flex flex-col items-center rounded-[2rem] border-2 border-dashed border-stone-200 bg-white/70 px-6 py-16 text-center sm:py-20">
                <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary-50 ring-1 ring-primary-100">
                  <PackageSearch
                    className="h-9 w-9 text-primary-700"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-ink-950">
                  No products found
                </h2>
                <p className="mt-2 max-w-sm leading-relaxed text-stone-500">
                  {searchQuery
                    ? `No results for "${searchQuery}". Try a different name, or clear your filters to see the full catalogue.`
                    : hasActiveFilters
                      ? "Nothing matches those filters yet. Clear them to see the full catalogue."
                      : "Products will appear here once added."}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={`mt-7 inline-flex items-center gap-2 rounded-2xl bg-ink-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-primary-700 ${focusRing}`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <p
                  aria-live="polite"
                  className="mb-4 text-sm font-medium text-stone-500"
                >
                  <span className="font-display font-bold text-ink-950">
                    {products.length}
                  </span>{" "}
                  product{products.length !== 1 ? "s" : ""} found
                  {page > 1 ? ` on page ${page}` : ""}
                </p>
                <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 xl:grid-cols-4">
                  {products.map((product) => (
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
              </>
            )}
          </div>
        </div>
        <nav
          aria-label="Product pages"
          className="mt-10 flex items-center justify-center gap-3"
        >
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
            className={`inline-flex items-center gap-1 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-ink-950 ring-1 ring-stone-200 transition enabled:hover:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </button>
          <span
            aria-current="page"
            className="rounded-full bg-ink-950 px-4 py-2 text-sm font-bold text-white"
          >
            Page {page}
          </span>
          <button
            type="button"
            disabled={(products?.length || 0) < pageSize}
            onClick={() => setPage((value) => value + 1)}
            className={`inline-flex items-center gap-1 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-ink-950 ring-1 ring-stone-200 transition enabled:hover:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </div>
  );
}
