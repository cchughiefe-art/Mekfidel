import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  CMS_COLUMNS,
  CMS_LIST_LIMIT,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { publicClient } from "@/lib/supabase/public";
import { readJsonBody } from "@/lib/server/api-helpers";

export async function GET() {
  const { data, error } = await publicClient()
    .from("uploaded_icons")
    .select(CMS_COLUMNS.uploaded_icons)
    .order("usage_count", { ascending: false })
    .limit(CMS_LIST_LIMIT);
  if (error) return publicCmsError();
  return publicJson(data);
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("uploaded_icons", "create", body),
      { status: 201 },
    );
  } catch (error) {
    return adminError(error);
  }
}
