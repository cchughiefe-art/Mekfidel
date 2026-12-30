"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchTerm } from "@/lib/utils/safe-content";
import { createClient } from "@/lib/supabase/client";
import { ProductCard } from "@/components/ui/product-card";
import { EmptyState } from "@/components/ui/empty-state";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import { useCart } from "@/providers/cart-provider";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X, Smartphone, ClipboardCheck } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import type { Product, Category, Brand } from "@/types";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

export default function ProductsClient() {
  const params = useSearchParams();
  return <ProductsCatalog key={params.toString()} />;
}

function ProductsCatalog() {
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { addItem } = useCart();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 300);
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
      debouncedSearch,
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
      if (debouncedSearch) {
        query = query.ilike("name", `%${searchTerm(debouncedSearch)}%`);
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

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="container-custom flex flex-wrap items-end justify-between gap-6 py-10">
          <div>
            <p className="eyebrow mb-3">Catalogue</p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Products
            </h1>
            <p className="mt-2 max-w-xl leading-relaxed text-slate-600">
              Browse repair tools, replacement screens, and spare parts.
              Availability and delivery are confirmed with you before you
              pay.
            </p>
          </div>
          <Link href="/phone-screen-compatibility" className="btn-outline shrink-0">
            <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            Check screen compatibility
          </Link>
        </div>
      </div>

      <div className="container-custom py-8">
        {/* Search & Filter Bar */}
        <div className="card sticky top-[76px] z-30 mb-8 flex flex-col gap-3 p-3 sm:flex-row sm:items-center lg:top-[92px]">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              aria-label="Search products"
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, model or part…"
              className="input-field border-transparent bg-slate-50 pl-12 shadow-none hover:border-slate-300 focus:bg-white"
            />
          </div>
          <div className="flex gap-3">
            <select
              value={sortBy}
              aria-label="Sort products"
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="input-field w-auto shrink-0"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name</option>
            </select>
            <button
              aria-label="Toggle product filters"
              aria-expanded={showFilters}
              onClick={() => setShowFilters(!showFilters)}
              className={`btn-outline shrink-0 px-4 ${showFilters ? "bg-blue-600 text-white" : ""}`}
            >
              <SlidersHorizontal className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-8 md:flex-row">
          {/* Filters Sidebar */}
          {showFilters && (
            <aside className="card h-fit w-full shrink-0 space-y-7 p-5 md:sticky md:top-[176px] md:w-64" aria-label="Product filters">
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-eyebrow text-slate-900">Category</h3>
                <div className="space-y-2">
                  {categories?.map((cat) => (
                    <button
                      key={cat.id}
                      aria-pressed={selectedCategory === cat.id}
                      onClick={() => (
                        setSelectedCategory(
                          selectedCategory === cat.id ? "" : cat.id,
                        ),
                        setPage(1)
                      )}
                      className={`flex min-h-[40px] w-full items-center justify-between rounded-lg border-l-4 px-3 py-2 text-left text-sm transition ${
                        selectedCategory === cat.id
                          ? "border-red-600 bg-blue-50 font-semibold text-blue-800"
                          : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-blue-700"
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-eyebrow text-slate-900">Brand</h3>
                <div className="space-y-2">
                  {brands?.map((brand) => (
                    <button
                      key={brand.id}
                      aria-pressed={selectedBrand === brand.id}
                      onClick={() => (
                        setSelectedBrand(
                          selectedBrand === brand.id ? "" : brand.id,
                        ),
                        setPage(1)
                      )}
                      className={`flex min-h-[40px] w-full items-center justify-between rounded-lg border-l-4 px-3 py-2 text-left text-sm transition ${
                        selectedBrand === brand.id
                          ? "border-red-600 bg-blue-50 font-semibold text-blue-800"
                          : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-blue-700"
                      }`}
                    >
                      {brand.name}
                    </button>
                  ))}
                </div>
              </div>

              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="btn-ghost text-sm flex items-center gap-1"
                >
                  <X className="w-4 h-4" /> Clear Filters
                </button>
              )}
            </aside>
          )}

          {/* Products Grid */}
          <div className="flex-1">
            {isLoading ? (
              <div className="grid min-h-[320px] grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 xl:grid-cols-4" aria-busy="true">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="skeleton aspect-square" />
                    <div className="skeleton h-4 w-3/4 rounded-lg" />
                    <div className="skeleton h-4 w-1/3 rounded-lg" />
                  </div>
                ))}
                <span className="sr-only">Loading products…</span>
              </div>
            ) : error ? (
              <CatalogueUnavailable onRetry={() => void refetch()} />
            ) : !products || products.length === 0 ? (
              <EmptyState
                icon={<Smartphone className="w-10 h-10 text-gray-500" />}
                title="No products found"
                description={
                  debouncedSearch
                    ? `No products match "${debouncedSearch}"${selectedCategory || selectedBrand ? " with the selected filters" : ""}. Try a different search or clear the filters.`
                    : selectedCategory || selectedBrand
                      ? "No products match the selected filters yet. Clear the filters to see the full catalogue."
                      : "Products will appear here once added. Contact the shop if you are looking for a specific part."
                }
                action={
                  hasActiveFilters ? (
                    <button onClick={clearFilters} className="btn-outline">
                      Clear Filters
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <p className="mb-4 text-sm font-medium text-slate-600" role="status">
                  {products.length} product{products.length !== 1 ? "s" : ""}{" "}
                  found
                </p>
                <div
                  className={
                    products.length <= 2
                      ? "grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6"
                      : "grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 xl:grid-cols-4"
                  }
                >
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onAddToCart={handleAddToCart}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
        <nav
          aria-label="Product pages"
          className="mt-8 flex items-center justify-center gap-4"
        >
          <button
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
            className="btn-outline disabled:opacity-40"
          >
            Previous
          </button>
          <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200">Page {page}</span>
          <button
            disabled={(products?.length || 0) < pageSize}
            onClick={() => setPage((value) => value + 1)}
            className="btn-outline disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      </div>
    </div>
  );
}
