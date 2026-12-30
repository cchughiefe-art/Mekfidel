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
  const data = await getPublicCms("footer_sections", id);
  if (!data) return publicCmsError();
  return publicJson(data);
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("footer_sections", "update", body, id),
    );
  } catch (error) {
    return adminError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(await manualAction("footer_sections", "delete", {}, id));
  } catch (error) {
    return adminError(error);
  }
}
