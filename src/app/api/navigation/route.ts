import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  listPublicCms,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { readJsonBody } from "@/lib/server/api-helpers";

const LOCATIONS = [
  "header",
  "footer_main",
  "footer_quick",
  "footer_categories",
  "mobile",
];

export async function GET(request: Request) {
  const location = new URL(request.url).searchParams.get("location");
  const filters: Array<[string, unknown]> = [["is_active", true]];
  if (location) {
    if (!LOCATIONS.includes(location)) return publicJson([]);
    filters.push(["location", location]);
  }
  const data = await listPublicCms("navigation_items", { filters });
  if (!data) return publicCmsError();
  return publicJson(data);
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(await manualAction("navigation_items", "create", body), {
      status: 201,
    });
  } catch (error) {
    return adminError(error);
  }
}
