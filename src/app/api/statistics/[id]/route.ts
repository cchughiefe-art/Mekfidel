import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  CMS_COLUMNS,
  isUuid,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { publicClient } from "@/lib/supabase/public";
import { readJsonBody } from "@/lib/server/api-helpers";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return publicCmsError();
  const { data, error } = await publicClient()
    .from("statistics")
    .select(CMS_COLUMNS.statistics)
    .eq("id", id)
    .eq("is_active", true)
    .eq("is_verified", true)
    .maybeSingle();
  if (error || !data) return publicCmsError();
  return publicJson(data);
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("statistics", "update", body, id),
    );
  } catch (error) {
    return adminError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(
      await manualAction("statistics", "delete", {}, id),
    );
  } catch (error) {
    return adminError(error);
  }
}
