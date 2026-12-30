import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import { CMS_COLUMNS, publicCmsError, publicJson } from "@/lib/api/public-cms";
import { publicClient } from "@/lib/supabase/public";
import { readJsonBody } from "@/lib/server/api-helpers";

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key");
  const supabase = publicClient();
  if (key) {
    if (key.length > 100) return publicCmsError();
    const { data, error } = await supabase
      .from("company_info")
      .select(CMS_COLUMNS.company_info)
      .eq("info_key", key)
      .eq("is_active", true)
      .maybeSingle();
    if (error || !data) return publicCmsError();
    return publicJson(data);
  }
  const { data, error } = await supabase
    .from("company_info")
    .select(CMS_COLUMNS.company_info)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .limit(200);
  if (error) return publicCmsError();
  return publicJson(data);
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("company_info", "create", body),
      { status: 201 },
    );
  } catch (error) {
    return adminError(error);
  }
}
