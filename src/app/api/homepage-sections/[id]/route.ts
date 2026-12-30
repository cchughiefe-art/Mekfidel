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
    .from("homepage_sections")
    .select(
      `${CMS_COLUMNS.homepage_sections},feature_cards(${CMS_COLUMNS.feature_cards})`,
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (error || !data) return publicCmsError();
  return publicJson({
    ...data,
    feature_cards: (data.feature_cards || [])
      .filter((card: { is_active: boolean }) => card.is_active)
      .sort(
        (a: { sort_order: number | null }, b: { sort_order: number | null }) =>
          (a.sort_order || 0) - (b.sort_order || 0),
      ),
  });
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("homepage_sections", "update", body, id),
    );
  } catch (error) {
    return adminError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(
      await manualAction("homepage_sections", "delete", {}, id),
    );
  } catch (error) {
    return adminError(error);
  }
}
