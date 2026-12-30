"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { searchTerm } from "@/lib/utils/safe-content";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils/format";
import { Search, Calendar, User, ArrowRight, FileText } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import { humaniseSlug } from "@/lib/site/seo";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

export default function BlogPage() {
  const supabase = createClient();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 300);

  const {
    data: posts,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["blog-posts", debouncedSearch],
    queryFn: async () => {
      let query = supabase
        .from("blog_posts")
        .select("*")
        .eq("is_published", true)
        .order("published_at", { ascending: false });

      if (debouncedSearch) {
        query = query.or(
          `title.ilike.%${searchTerm(debouncedSearch)}%,content.ilike.%${searchTerm(debouncedSearch)}%,excerpt.ilike.%${searchTerm(debouncedSearch)}%`,
        );
      }

      const { data, error } = await query.limit(60);
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="container-custom py-12 md:py-16">
          <div className="max-w-3xl mx-auto text-center">
            <p className="eyebrow eyebrow-center mb-4">Guides &amp; updates</p>
            <h1 className="mb-4 text-3xl font-bold tracking-tight text-slate-900 md:text-5xl">
              Our Blog
            </h1>
            <p className="mb-8 text-lead text-slate-600">
              Tips, guides, and insights about mobile phones, accessories,
              repairs, and technology.
            </p>
            <div className="relative max-w-md mx-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" aria-hidden="true" />
              <label className="sr-only" htmlFor="blog-search">Search articles</label>
              <input
                id="blog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles..."
                className="input-field pl-12"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="container-custom py-12">
        {isLoading ? (
          <div className="grid min-h-[320px] gap-8 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"><div className="skeleton aspect-video" /><div className="skeleton h-4 w-3/4 rounded-lg" /><div className="skeleton h-4 w-1/2 rounded-lg" /></div>
            ))}
            <span className="sr-only">Loading articles…</span>
          </div>
        ) : error ? (
          <ErrorState title="Articles temporarily unavailable" message="Our blog is having a technical issue. Please check back shortly, or contact the shop for help choosing the right part." onRetry={() => void refetch()} />
        ) : !posts || posts.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-10 h-10" />}
            title={debouncedSearch ? "No articles match your search" : "No blog posts yet"}
            description={
              debouncedSearch
                ? `Nothing matched "${debouncedSearch}". Try a different search term.`
                : "Blog posts will appear here once published."
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <Link key={post.id} href={`/blog/${post.slug}`} className="group block h-full">
                <article className="card card-hover h-full overflow-hidden">
                  <div className="aspect-video overflow-hidden bg-slate-100">
                    {post.image ? (
                      <OptimizedImage
                        src={post.image}
                        alt={post.title}
                        width={800}
                        height={450}
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 400px"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <PlaceholderImage className="aspect-video rounded-none" />
                    )}
                  </div>
                  <div className="space-y-3 p-6">
                    {post.category && (
                      <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-eyebrow text-blue-800 ring-1 ring-inset ring-blue-100">
                        {humaniseSlug(post.category)}
                      </span>
                    )}
                    <h2 className="line-clamp-2 text-xl font-bold tracking-tight text-slate-900 transition-colors group-hover:text-blue-700">
                      {post.title}
                    </h2>
                    <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">
                      {post.excerpt}
                    </p>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                      <div className="flex items-center gap-4 text-sm font-medium text-slate-600">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {formatDate(post.published_at || post.created_at)}
                        </span>
                        {post.author && (
                          <span className="flex items-center gap-1">
                            <User className="w-4 h-4" />
                            {post.author}
                          </span>
                        )}
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-blue-700 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                    </div>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
