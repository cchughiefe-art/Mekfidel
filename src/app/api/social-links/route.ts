import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  listPublicCms,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { readJsonBody } from "@/lib/server/api-helpers";

export async function GET() {
  const data = await listPublicCms("social_links", {
    filters: [["is_visible", true]],
  });
  if (!data) return publicCmsError();
  return publicJson(data);
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(await manualAction("social_links", "create", body), {
      status: 201,
    });
  } catch (error) {
    return adminError(error);
  }
}
