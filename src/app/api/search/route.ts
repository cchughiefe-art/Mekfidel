import { searchTerm } from "@/lib/utils/safe-content";
import { NextRequest, NextResponse } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  clientIp,
  consumeLimit,
  PUBLIC_CACHE_HEADERS,
  tooManyRequests,
} from "@/lib/server/api-helpers";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchTerm(searchParams.get("q") || "");

  if (!q || q.length < 2) {
    return NextResponse.json(
      { products: [], posts: [] },
      { headers: PUBLIC_CACHE_HEADERS },
    );
  }

  try {
    try {
      const allowed = await consumeLimit(
        createServiceRoleClient(),
        "search-ip",
        clientIp(request),
        60,
        60,
      );
      if (!allowed) return tooManyRequests(60, "Too many searches. Please wait a minute.");
    } catch {
      // Rate limiting must not take search down when unconfigured.
    }
    const supabase = publicClient();
    const [productsRes, postsRes] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, slug, price, images, category:categories(name)")
        .eq("is_active", true)
        .or(`name.ilike.%${q}%,description.ilike.%${q}%,sku.ilike.%${q}%`)
        .limit(5),
      supabase
        .from("blog_posts")
        .select("id, title, slug, excerpt")
        .eq("is_published", true)
        .or(`title.ilike.%${q}%,excerpt.ilike.%${q}%`)
        .limit(5),
    ]);

    if (productsRes.error || postsRes.error)
      throw new Error("Search unavailable");
    return NextResponse.json(
      {
        products: productsRes.data || [],
        posts: postsRes.data || [],
      },
      { headers: PUBLIC_CACHE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { error: "Search is temporarily unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
