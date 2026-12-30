"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { Modal } from "@/components/ui/modal";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Search, X, Smartphone } from "lucide-react";
import { fetchWithTimeout } from "@/lib/site/fetch-timeout";

export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{
    products: Array<{
      id: string;
      slug: string;
      name: string;
      price: number;
      images: string[];
      category?: { name: string };
    }>;
    posts: Array<{ id: string; slug: string; title: string; excerpt?: string }>;
  }>({ products: [], posts: [] });
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    if (query.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setSearchError("");
      try {
        const res = await fetchWithTimeout(
          `/api/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal },
          8000,
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Search failed");
        if (!controller.signal.aborted) setResults(data);
      } catch {
        if (!controller.signal.aborted) {
          setSearchError("Search could not be loaded. Try again.");
          setResults({ products: [], posts: [] });
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const visibleResults =
    query.length >= 2 ? results : { products: [], posts: [] };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Search the website"
      size="full"
    >
      <div className="-m-5 mb-0 border-b border-slate-100 bg-slate-50/70 p-5 sm:-m-6 sm:mb-0 sm:p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-300 bg-white px-4 shadow-xs transition focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/15">
          <Search className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search products and blog"
            placeholder="Search by model, part, screen code or article…"
            className="min-h-[52px] min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-500 sm:text-lg"
            autoFocus
          />
          <button
            aria-label="Close search"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="max-h-96 overflow-y-auto pt-4">
        {searchError && (
          <p role="alert" className="text-sm text-red-600">
            {searchError}
          </p>
        )}
        {loading && (
          <div className="flex justify-center py-8">
            <div className="animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full" />
          </div>
        )}
        {!loading &&
          !searchError &&
          visibleResults.products.length === 0 &&
          visibleResults.posts.length === 0 &&
          query.length >= 2 && (
            <p className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-slate-600">
              No results found for &quot;{query}&quot;
            </p>
          )}
        {visibleResults.products.length > 0 && (
          <div className="mb-6">
            <h4 className="mb-3 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
              Products
            </h4>
            <div className="space-y-2">
              {visibleResults.products.map((product) => (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  onClick={onClose}
                  className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-blue-50/70"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
                    {product.images?.[0] ? (
                      <OptimizedImage
                        src={product.images[0]}
                        alt=""
                        width={96}
                        height={96}
                        sizes="48px"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600">
                        <Smartphone className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{product.name}</p>
                    <p className="text-sm font-medium tabular-nums text-slate-600">
                      ₦{product.price?.toLocaleString()}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
        {visibleResults.posts.length > 0 && (
          <div>
            <h4 className="mb-3 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
              Blog Posts
            </h4>
            <div className="space-y-2">
              {visibleResults.posts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  onClick={onClose}
                  className="block p-2 rounded-xl hover:bg-blue-50/70 transition-colors"
                >
                  <p className="font-medium text-gray-900">{post.title}</p>
                  <p className="text-sm font-medium tabular-nums text-slate-600">{post.excerpt}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
