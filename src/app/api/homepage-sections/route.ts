import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import { CMS_COLUMNS, publicCmsError, publicJson } from "@/lib/api/public-cms";
import { publicClient } from "@/lib/supabase/public";
import { readJsonBody } from "@/lib/server/api-helpers";

export async function GET() {
  const { data, error } = await publicClient()
    .from("homepage_sections")
    .select(
      `${CMS_COLUMNS.homepage_sections},feature_cards(${CMS_COLUMNS.feature_cards})`,
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .limit(200);
  if (error) return publicCmsError();
  return publicJson(
    (data || []).map((section) => ({
      ...section,
      feature_cards: (section.feature_cards || [])
        .filter((card: { is_active: boolean }) => card.is_active)
        .sort(
          (a: { sort_order: number | null }, b: { sort_order: number | null }) =>
            (a.sort_order || 0) - (b.sort_order || 0),
        ),
    })),
  );
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("homepage_sections", "create", body),
      { status: 201 },
    );
  } catch (error) {
    return adminError(error);
  }
}
