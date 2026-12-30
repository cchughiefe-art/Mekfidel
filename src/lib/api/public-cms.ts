import "server-only";
import { NextResponse } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import { PUBLIC_CACHE_HEADERS } from "@/lib/server/api-helpers";

/**
 * Public CMS GETs: explicit columns, bounded lists, shared cache headers
 * and generic errors. Reads use the anon client so RLS still applies;
 * mutations go through manualAction (admin/editor, audited).
 */
export const CMS_COLUMNS = {
  company_info:
    "id,info_key,info_type,title,content,image,icon_library,icon_name,sort_order,is_active,created_at,updated_at",
  feature_cards:
    "id,section_id,title,description,icon_library,icon_name,icon_color,url,sort_order,is_active,created_at,updated_at",
  footer_sections:
    "id,section_key,title,content,icon_library,icon_name,links,sort_order,is_active,created_at,updated_at",
  homepage_sections:
    "id,section_key,section_type,title,subtitle,description,button_text,button_url,image,background_image,icon,color,background_color,sort_order,is_active,metadata,created_at,updated_at",
  uploaded_icons:
    // icon-renderer needs svg_content; the list is capped at 200 rows.
    "id,name,slug,svg_content,tags,width,height,usage_count,created_at",
  navigation_items:
    "id,location,label,url,icon_library,icon_name,parent_id,sort_order,is_active,is_new_tab,created_at,updated_at",
  services:
    "id,title,description,icon,color,features,order_index,is_active,created_at,updated_at",
  social_links:
    "id,platform,label,icon_library,icon_name,url,is_visible,sort_order,created_at,updated_at",
  statistics:
    "id,context,label,value,suffix,icon_library,icon_name,sort_order,is_active,is_verified,created_at,updated_at",
} as const;

export type PublicCmsTable = keyof typeof CMS_COLUMNS;

export const CMS_LIST_LIMIT = 200;

export function publicJson(data: unknown) {
  return NextResponse.json(data, { headers: PUBLIC_CACHE_HEADERS });
}

export function publicCmsError() {
  return NextResponse.json(
    { error: "Content is temporarily unavailable" },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  );
}

interface ListOptions {
  filters?: Array<[string, unknown]>;
  orderBy?: string;
}

/** List active rows of a public CMS table. Returns null on query failure. */
export async function listPublicCms(
  table: PublicCmsTable,
  options: ListOptions = {},
): Promise<unknown[] | null> {
  let query = publicClient()
    .from(table)
    .select(CMS_COLUMNS[table] as string)
    .order(options.orderBy || "sort_order", { ascending: true })
    .limit(CMS_LIST_LIMIT);
  for (const [column, value] of options.filters || [])
    query = query.eq(column, value);
  const { data, error } = await query;
  if (error) return null;
  return (data || []) as unknown[];
}

/** Fetch one active row by id. Returns null when missing or on failure. */
export async function getPublicCms(
  table: PublicCmsTable,
  id: string,
  activeColumn: string | null = "is_active",
): Promise<unknown> {
  if (!isUuid(id)) return null;
  let query = publicClient()
    .from(table)
    .select(CMS_COLUMNS[table] as string)
    .eq("id", id);
  if (activeColumn) query = query.eq(activeColumn, true);
  const { data, error } = await query.maybeSingle();
  if (error) return null;
  return data;
}
