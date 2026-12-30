import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  clientIp,
  consumeLimit,
  readJsonBody,
  tooManyRequests,
} from "@/lib/server/api-helpers";

export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    type: z.enum(["product", "blog"]),
    id: z.string().uuid(),
  })
  .strict();

/**
 * Rate-limited view counting. The increment_* RPCs are service-role only;
 * clients POST { type: "product" | "blog", id } here instead of calling
 * the RPC directly. Repeat views from one IP count at most 5/hour/item.
 */
export async function POST(request: Request) {
  try {
    const parsed = bodySchema.safeParse(await readJsonBody(request, 1024));
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid view" }, { status: 400 });
    const db = createServiceRoleClient();
    const ip = clientIp(request);
    const allowedIp = await consumeLimit(db, "views-ip", ip, 120, 3600);
    if (!allowedIp) return tooManyRequests(3600);
    const allowedItem = await consumeLimit(
      db,
      "views-item",
      `${ip}:${parsed.data.type}:${parsed.data.id}`,
      5,
      3600,
    );
    if (!allowedItem)
      return NextResponse.json({ success: true, counted: false });
    const { error } =
      parsed.data.type === "product"
        ? await db.rpc("increment_product_views", {
            product_id: parsed.data.id,
          })
        : await db.rpc("increment_blog_views", { post_id: parsed.data.id });
    if (error)
      return NextResponse.json(
        { error: "View could not be recorded" },
        { status: 503 },
      );
    return NextResponse.json({ success: true, counted: true });
  } catch {
    return NextResponse.json(
      { error: "View could not be recorded" },
      { status: 503 },
    );
  }
}
