import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  listPublicCms,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { readJsonBody } from "@/lib/server/api-helpers";
import { isUuid } from "@/lib/api/public-cms";
export async function GET(request: Request) {
  const sectionId = new URL(request.url).searchParams.get("section_id");
  const filters: Array<[string, unknown]> = [["is_active", true]];
  if (sectionId) {
    if (!isUuid(sectionId))
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    filters.push(["section_id", sectionId]);
  }
  const data = await listPublicCms("feature_cards", { filters });
  if (!data) return publicCmsError();
  return publicJson(data);
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(await manualAction("feature_cards", "create", body), {
      status: 201,
    });
  } catch (error) {
    return adminError(error);
  }
}
