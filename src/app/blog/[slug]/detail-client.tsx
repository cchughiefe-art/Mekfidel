"use client";
import type { DatabaseRow } from "@/types/database";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils/format";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronRight,
  Eye,
  MessageCircle,
  User,
} from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/error-state";

export default function BlogPostPage({
  initialPost,
}: {
  initialPost: DatabaseRow<"blog_posts">;
}) {
  const params = useParams();
  const supabase = createClient();

  const {
    data: post,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["blog-post", params.slug],
    initialData: initialPost,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("*")
        .eq("slug", params.slug)
        .single();
      if (error) throw error;

      // Increment views
      try {
        await supabase.rpc("increment_blog_views", {
          post_id: data.id,
        });
      } catch {
        // Ignore view count errors
      }

      return data;
    },
  });

  if (isLoading)
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 bg-primary-50/40">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-slate-500">Loading article…</p>
      </div>
    );
  if (error)
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-primary-50/40 py-16">
        <ErrorState onRetry={refetch} />
      </div>
    );
  if (!post)
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-primary-50/40 px-4 py-16">
        <div className="w-full max-w-md rounded-3xl border border-dashed border-primary-200 bg-white px-6 py-12 text-center shadow-sm">
          <p className="font-display text-2xl font-bold tracking-tight text-ink-950">
            Post not found
          </p>
          <p className="mt-2 leading-relaxed text-slate-600">
            This article may have been moved or unpublished.
          </p>
          <Link
            href="/blog"
            className="mt-7 inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl bg-primary-600 px-6 py-3 font-semibold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            Back to Blog
          </Link>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="border-b border-primary-100/70 bg-primary-50/50">
        <div className="container-custom py-4">
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-sm text-slate-500">
              <li>
                <Link
                  href="/"
                  className="rounded-md px-1 py-1 font-medium transition hover:text-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                >
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </li>
              <li>
                <Link
                  href="/blog"
                  className="rounded-md px-1 py-1 font-medium transition hover:text-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                >
                  Blog
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </li>
              <li
                aria-current="page"
                className="max-w-[45vw] truncate px-1 py-1 font-medium text-ink-950 sm:max-w-xs"
              >
                {post.title}
              </li>
            </ol>
          </nav>
        </div>
      </div>

      <article className="container-custom py-12 md:py-16">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/blog"
            className="mb-10 inline-flex min-h-[2.75rem] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-primary-200 hover:text-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Blog
          </Link>

          <div className="space-y-6">
            {post.category && (
              <span className="inline-flex rounded-full border border-primary-100 bg-primary-50 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-primary-700">
                {post.category}
              </span>
            )}

            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-ink-950 md:text-5xl md:leading-[1.1]">
              {post.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-dashed border-slate-200 py-4 text-sm text-slate-500">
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
              {post.views > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-primary-600" aria-hidden="true" />
                  {post.views} views
                </span>
              )}
            </div>

            {post.image && (
              <div className="aspect-video overflow-hidden rounded-3xl shadow-md ring-1 ring-black/5">
                <OptimizedImage
                  src={post.image}
                  alt={post.title}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="space-y-5 text-[1.05rem] leading-8 text-slate-700">
              {post.content
                ?.split("\n")
                .map((paragraph: string, idx: number) =>
                  paragraph.trim() ? <p key={idx}>{paragraph}</p> : null,
                )}
            </div>

            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-dashed border-slate-200 pt-6">
                {post.tags.map((tag: string) => (
                  <span
                    key={tag}
                    className="rounded-full border border-slate-200 bg-primary-50/60 px-3.5 py-1.5 text-sm font-medium text-slate-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Help CTA */}
          <div className="relative mt-14 overflow-hidden rounded-3xl bg-ink-950 px-6 py-10 text-white sm:px-10">
            <div
              aria-hidden="true"
              className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary-500/25 blur-3xl"
            />
            <div className="relative">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
                Need a hand?
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight md:text-3xl">
                Not sure which part fits your phone?
              </h2>
              <p className="mt-3 max-w-lg leading-relaxed text-white/70">
                Check screen compatibility first, then confirm with the shop
                before you pay — so you order the right part first time.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/phone-screen-compatibility"
                  className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl bg-accent-400 px-6 py-3 font-bold text-ink-950 transition hover:bg-accent-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/50"
                >
                  Check compatibility
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Contact the shop
                </Link>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
