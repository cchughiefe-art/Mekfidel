"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { searchTerm } from "@/lib/utils/safe-content";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils/format";
import { Search, Calendar, User, ArrowRight, FileText } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PlaceholderImage } from "@/components/ui/placeholder-image";

export default function BlogPage() {
  const supabase = createClient();
  const [searchQuery, setSearchQuery] = useState("");

  const {
    data: posts,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["blog-posts", searchQuery],
    queryFn: async () => {
      let query = supabase
        .from("blog_posts")
        .select("*")
        .eq("is_published", true)
        .order("published_at", { ascending: false });

      if (searchQuery) {
        query = query.or(
          `title.ilike.%${searchTerm(searchQuery)}%,content.ilike.%${searchTerm(searchQuery)}%,excerpt.ilike.%${searchTerm(searchQuery)}%`,
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="min-h-screen bg-primary-50/40">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-accent-500/10 blur-3xl"
        />
        <div className="container-custom relative py-16 md:py-24">
          <div className="max-w-3xl">
            <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
              <span aria-hidden="true" className="h-px w-10 bg-accent-400" />
              Guides &amp; tips
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight md:text-6xl">
              Our Blog
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
              Tips, guides, and insights about mobile phones, accessories,
              repairs, and technology.
            </p>
            <div className="relative mt-10 max-w-xl">
              <label htmlFor="blog-search" className="sr-only">
                Search articles
              </label>
              <Search
                className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="blog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles..."
                className="min-h-[3.5rem] w-full rounded-2xl border border-transparent bg-white py-4 pl-[3.25rem] pr-5 text-ink-950 shadow-2xl placeholder:text-slate-400 focus:border-primary-400 focus:outline-none focus:ring-4 focus:ring-primary-500/30"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="container-custom py-12 md:py-16">
        {isLoading ? (
          <div className="flex flex-col items-center gap-4 py-20">
            <Spinner size="lg" />
            <p className="text-sm font-medium text-slate-500">
              Loading articles…
            </p>
          </div>
        ) : error ? (
          <ErrorState title="Articles temporarily unavailable" message="Our blog is having a technical issue. Please check back shortly, or contact the shop for help choosing the right part." onRetry={() => void refetch()} />
        ) : !posts || posts.length === 0 ? (
          <div className="mx-auto max-w-3xl rounded-3xl border border-dashed border-primary-200 bg-white shadow-sm">
            <EmptyState
              icon={<FileText className="h-10 w-10 text-primary-600" aria-hidden="true" />}
              title={searchQuery ? "No articles match your search" : "No blog posts yet"}
              description={
                searchQuery
                  ? "Try a shorter keyword, or browse parts and tools while you wait for new guides."
                  : "Blog posts will appear here once published. In the meantime, browse parts and tools or ask the shop for help choosing the right part."
              }
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="inline-flex min-h-[3rem] items-center justify-center rounded-2xl bg-primary-600 px-6 py-3 font-semibold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
                    >
                      Clear search
                    </button>
                  )}
                  <Link
                    href="/products"
                    className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl border-2 border-primary-600 px-6 py-3 font-semibold text-primary-700 transition hover:bg-primary-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
                  >
                    Browse parts and tools
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </Link>
                </div>
              }
            />
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 md:gap-8 lg:grid-cols-3">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
              >
                <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition duration-300 group-hover:-translate-y-1 group-hover:border-primary-200 group-hover:shadow-xl group-hover:shadow-primary-900/5">
                  <div className="aspect-video overflow-hidden bg-primary-50">
                    {post.image ? (
                      <OptimizedImage
                        src={post.image}
                        alt={post.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <PlaceholderImage className="aspect-video rounded-none" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col space-y-4 p-6 md:p-7">
                    {post.category && (
                      <span className="inline-flex w-fit rounded-full border border-primary-100 bg-primary-50 px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary-700">
                        {post.category}
                      </span>
                    )}
                    <h2 className="line-clamp-2 font-display text-xl font-bold tracking-tight text-ink-950 transition-colors group-hover:text-primary-700">
                      {post.title}
                    </h2>
                    <p className="line-clamp-2 text-sm leading-relaxed text-slate-500">
                      {post.excerpt}
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-dashed border-slate-200 pt-4">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 text-primary-600" aria-hidden="true" />
                          {formatDate(post.published_at || post.created_at)}
                        </span>
                        {post.author && (
                          <span className="inline-flex items-center gap-1.5">
                            <User className="h-4 w-4 text-primary-600" aria-hidden="true" />
                            {post.author}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary-700">
                        Read
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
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
