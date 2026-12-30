import Image, { type ImageProps } from "next/image";

/**
 * Optimise trusted storage images; preserve externally hosted CMS assets
 * without proxying arbitrary hosts. When the project Supabase host is known
 * from the environment, only that host is trusted for optimization —
 * another project's images are served unoptimized instead of being
 * laundered through this site's optimizer.
 */
const PROJECT_SUPABASE_HOST = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
      : null;
  } catch {
    return null;
  }
})();

function isTrusted(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "https:") return false;
    if (PROJECT_SUPABASE_HOST) return hostname === PROJECT_SUPABASE_HOST;
    return /^[^/]+\.supabase\.(co|in)$/.test(hostname);
  } catch {
    return false;
  }
}

export function OptimizedImage({
  width = 800,
  height = 800,
  alt,
  src,
  unoptimized,
  sizes = "(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 640px",
  loading,
  priority,
  ...props
}: ImageProps) {
  const url = typeof src === "string" ? src : "";
  return (
    <Image
      alt={alt}
      width={width}
      height={height}
      src={src}
      unoptimized={unoptimized ?? !isTrusted(url)}
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : (loading ?? "lazy")}
      {...props}
    />
  );
}
