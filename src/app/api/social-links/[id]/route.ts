import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextResponse } from "next/server";
import {
  getPublicCms,
  publicCmsError,
  publicJson,
} from "@/lib/api/public-cms";
import { readJsonBody } from "@/lib/server/api-helpers";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const data = await getPublicCms("social_links", id, "is_visible");
  if (!data) return publicCmsError();
  return publicJson(data);
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("social_links", "update", body, id),
    );
  } catch (error) {
    return adminError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(await manualAction("social_links", "delete", {}, id));
  } catch (error) {
    return adminError(error);
  }
}
