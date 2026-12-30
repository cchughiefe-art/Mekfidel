import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  listPublicCms,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { readJsonBody } from "@/lib/server/api-helpers";

export async function GET() {
  const data = await listPublicCms("services", {
    filters: [["is_active", true]],
    orderBy: "order_index",
  });
  if (!data) return publicCmsError();
  return publicJson(data);
}

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(await manualAction("services", "create", body), {
      status: 201,
    });
  } catch (error) {
    return adminError(error);
  }
}
