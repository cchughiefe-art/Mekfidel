"use client";
import type { DatabaseRow } from "@/types/database";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils/format";
import { Calendar, User, ArrowLeft, ChevronLeft } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/error-state";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import { humaniseSlug } from "@/lib/site/seo";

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
        await fetch("/api/views", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "blog", id: data.id }),
        });
      } catch {
        // Ignore view count errors
      }

      return data;
    },
  });

  if (isLoading)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  if (error)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <ErrorState onRetry={refetch} />
      </div>
    );
  if (!post)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="font-medium text-slate-600">Post not found</p>
      </div>
    );

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="border-b border-slate-100 bg-slate-50">
        <div className="container-custom py-4">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
            <Link href="/" className="rounded px-1 py-0.5 transition hover:text-blue-700">
              Home
            </Link>
            <ChevronLeft className="h-3.5 w-3.5 rotate-180 text-slate-400" aria-hidden="true" />
            <Link href="/blog" className="rounded px-1 py-0.5 transition hover:text-blue-700">
              Blog
            </Link>
            <ChevronLeft className="h-3.5 w-3.5 rotate-180 text-slate-400" aria-hidden="true" />
            <span className="font-semibold text-slate-900" aria-current="page">{post.title}</span>
          </nav>
        </div>
      </div>

      <article className="container-custom py-12 md:py-16">
        <div className="max-w-3xl mx-auto">
          <Link
            href="/blog"
            className="btn-ghost mb-8 -ml-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Blog
          </Link>

          <div className="mb-10 aspect-video overflow-hidden rounded-3xl shadow-card ring-1 ring-slate-200">
            {post.image ? (
              <OptimizedImage
                src={post.image}
                alt={post.title}
                width={1200}
                height={675}
                sizes="(max-width: 768px) 100vw, 768px"
                priority
                className="w-full h-full object-cover"
              />
            ) : (
              <PlaceholderImage
                text={humaniseSlug(post.category) || "Mekfidel"}
                className="aspect-video rounded-none"
              />
            )}
          </div>

          <div className="space-y-6">
            {post.category && (
              <span className="inline-flex rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-eyebrow text-blue-800 ring-1 ring-inset ring-blue-100">
                {humaniseSlug(post.category)}
              </span>
            )}

            <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900 md:text-5xl">
              {post.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-100 py-4 text-sm font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                {formatDate(post.published_at || post.created_at)}
              </span>
              {post.author && (
                <span className="flex items-center gap-1.5">
                  <User className="w-4 h-4" />
                  {post.author}
                </span>
              )}
              {post.views > 0 && <span>{post.views} views</span>}
            </div>

            <div className="article-body text-[1.0625rem]">
              {post.content
                ?.split("\n")
                .map((paragraph: string, idx: number) =>
                  paragraph.trim() ? <p key={idx}>{paragraph}</p> : null,
                )}
            </div>

            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-6">
                {post.tags.map((tag: string) => (
                  <span
                    key={tag}
                    className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-inset ring-slate-200"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
