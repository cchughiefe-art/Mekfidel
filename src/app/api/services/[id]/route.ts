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
  const data = await getPublicCms("services", id);
  if (!data) return publicCmsError();
  return publicJson(data);
}

// Updates/deletes go through the audited manual-action engine (validation,
// role checks, rollback journal). Auth failures return 401/403 via adminError.
async function update(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    return NextResponse.json(
      await manualAction("services", "update", body, id),
    );
  } catch (error) {
    return adminError(error);
  }
}

export const PATCH = update;
export const PUT = update;

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(
      await manualAction("services", "delete", {}, id),
    );
  } catch (error) {
    return adminError(error);
  }
}
