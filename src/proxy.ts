import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const protectedApiPrefixes = [
  "/api/company-info",
  "/api/feature-cards",
  "/api/footer",
  "/api/homepage-sections",
  "/api/icons",
  "/api/navigation",
  "/api/services",
  "/api/social-links",
  "/api/statistics",
  "/api/upload",
];

/** Cookie-authenticated API surface. Public checkout (POST /api/orders),
 * newsletter, search, views and secret-authenticated cron stay public here;
 * their routes enforce their own limits/secrets. */
function isProtectedApi(pathname: string, method: string): boolean {
  if (pathname.startsWith("/api/admin")) return true;
  if (pathname.startsWith("/api/ai-cms")) return true;
  if (pathname.startsWith("/api/orders")) return method !== "POST";
  return (
    method !== "GET" &&
    protectedApiPrefixes.some((prefix) => pathname.startsWith(prefix))
  );
}

export async function proxy(request: NextRequest) {
  const isAdminPage = request.nextUrl.pathname.startsWith("/admin");
  const isProtectedApiMutation = isProtectedApi(
    request.nextUrl.pathname,
    request.method,
  );

  if (!isAdminPage && !isProtectedApiMutation) {
    return NextResponse.next();
  }

  // CSRF: cookie-authenticated mutations must come from our own origin.
  if (
    isProtectedApiMutation &&
    !["GET", "HEAD", "OPTIONS"].includes(request.method)
  ) {
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    const source = origin || referer;
    let sameOrigin = false;
    if (source) {
      try {
        sameOrigin = new URL(source).host === request.nextUrl.host;
      } catch {
        sameOrigin = false;
      }
    }
    if (!sameOrigin)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return isAdminPage
      ? NextResponse.redirect(new URL("/auth/login", request.url))
      : NextResponse.json(
          { error: "Authentication is not configured" },
          { status: 503 },
        );
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  let authorized = false;
  let role: string | undefined;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    role = profile?.role;
    authorized = profile?.role === "admin" || profile?.role === "editor";
  }

  if (!authorized) {
    if (isProtectedApiMutation) {
      return NextResponse.json(
        { error: user ? "Forbidden" : "Unauthorized" },
        { status: user ? 403 : 401 },
      );
    }

    const loginUrl = new URL("/auth/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (
    isAdminPage &&
    role === "editor" &&
    ![
      "homepage",
      "navigation",
      "footer",
      "services",
      "blog",
      "testimonials",
      "faqs",
      "media",
      "icons",
      "history",
      "content",
    ].includes(request.nextUrl.pathname.split("/")[2])
  ) {
    const redirect = NextResponse.redirect(
      new URL("/admin/homepage", request.url),
    );
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*"],
};
