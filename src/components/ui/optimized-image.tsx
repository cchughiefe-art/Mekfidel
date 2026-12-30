import Image, { type ImageProps } from "next/image";
// Optimise trusted storage images; preserve externally hosted CMS assets without proxying arbitrary hosts.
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
  const trusted = /^https:\/\/[^/]+\.supabase\.(co|in)\//.test(url);
  return (
    <Image
      alt={alt}
      width={width}
      height={height}
      src={src}
      unoptimized={unoptimized ?? (!trusted && !url.startsWith("/"))}
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : (loading ?? "lazy")}
      {...props}
    />
  );
}
