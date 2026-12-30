import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  listPublicCms,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { readJsonBody } from "@/lib/server/api-helpers";

export async function GET(request: Request) {
  const context = new URL(request.url).searchParams.get("context");
  const filters: Array<[string, unknown]> = [
    ["is_verified", true],
    ["is_active", true],
  ];
  if (context) {
    if (context.length > 100) return publicJson([]);
    filters.push(["context", context]);
  }
  const data = await listPublicCms("statistics", { filters });
  if (!data) return publicCmsError();
  return publicJson(data);
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(await manualAction("statistics", "create", body), {
      status: 201,
    });
  } catch (error) {
    return adminError(error);
  }
}
