"use client";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
export function PageText({ placement }: { placement: "top" | "bottom" }) {
  const path = usePathname();
  const page = path === "/" ? "home" : path.split("/")[1];
  const { data, error } = useQuery({
    queryKey: ["public-page-text", page],
    queryFn: async () => {
      const { data, error } = await createClient()
        .from("content_blocks")
        .select("id,title,content,position")
        .eq("page", page)
        .eq("is_active", true)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  if (error)
    return (
      <p role="alert" className="container-custom py-4 text-sm text-slate-500">
        Additional page text could not be loaded.
      </p>
    );
  const rows = data?.filter(
    (row) => (row.position === "top" ? "top" : "bottom") === placement,
  );
  if (!rows?.length) return null;
  return (
    <section className="border-y border-primary-100/70 bg-primary-50/40 py-14 md:py-20">
      <div className="container-custom max-w-3xl space-y-10">
        {rows.map((row) => (
          <article key={row.id}>
            {row.title && (
              <h2 className="mb-4 flex items-start gap-3 font-display text-2xl font-bold tracking-tight text-ink-950 md:text-3xl">
                <span
                  aria-hidden="true"
                  className="mt-2 h-6 w-1.5 shrink-0 rounded-full bg-accent-400"
                />
                {row.title}
              </h2>
            )}
            <p className="whitespace-pre-line text-base leading-relaxed text-slate-600 md:text-lg md:leading-relaxed">
              {row.content}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
