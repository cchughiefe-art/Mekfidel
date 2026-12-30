import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { z } from "zod";
import { NextResponse } from "next/server";
import {
  createAdminClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { notifyOrderStatusChange } from "@/lib/notifications/outbox";
import { readJsonBody } from "@/lib/server/api-helpers";

/**
 * Admin order update contract (administrator only):
 *   status?: pending|confirmed|processing|ready|delivered|cancelled
 *   notes?: string|null
 *   payment_status?: unpaid|partial|paid|refunded
 *   amount_paid?: number >= 0
 *   confirmed_delivery_fee?: number >= 0   (sets delivery_fee + confirmed)
 *   delivery_fee?: number >= 0             (alias of confirmed_delivery_fee)
 *   delivery_fee_confirmed?: boolean       (true confirms current fee,
 *                                           false unconfirms while pending)
 *   grand_total?/total?: number            (validated, never stored directly;
 *                                           totals are recomputed server-side)
 * Delivered requires a confirmed delivery fee and payment_status='paid',
 * except cash_on_delivery (cash collected at the door; record amount_paid
 * after delivery). Confirmed-or-later requires a confirmed delivery fee.
 */
const patchSchema = z
  .object({
    status: z
      .enum([
        "pending",
        "confirmed",
        "processing",
        "ready",
        "delivered",
        "cancelled",
      ])
      .optional(),
    notes: z.string().max(2000).nullable().optional(),
    payment_status: z
      .enum(["unpaid", "partial", "paid", "refunded"])
      .optional(),
    amount_paid: z.number().finite().min(0).max(100_000_000).optional(),
    confirmed_delivery_fee: z
      .number()
      .finite()
      .min(0)
      .max(10_000_000)
      .optional(),
    delivery_fee: z.number().finite().min(0).max(10_000_000).optional(),
    delivery_fee_confirmed: z.boolean().optional(),
    grand_total: z.number().finite().min(0).optional(),
    total: z.number().finite().min(0).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "No changes supplied",
  });

const ORDER_COLUMNS =
  "id,status,notes,subtotal,delivery_fee,delivery_fee_confirmed,confirmed_delivery_fee,delivery_zone,grand_total,total,payment_method,payment_status,amount_paid,payment_updated_at,reservation_expires_at,created_at,customer_name,customer_email,customer_phone,customer_address,state,city";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await createAdminClient(true);
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success)
      return NextResponse.json({ error: "Invalid order" }, { status: 400 });
    const parsed = patchSchema.safeParse(await readJsonBody(request, 16384));
    if (!parsed.success)
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order update" },
        { status: 400 },
      );
    const body = parsed.data;
    const db = createServiceRoleClient();
    const { data: before } = await db
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (!before)
      return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const confirmedFee = body.confirmed_delivery_fee ?? body.delivery_fee;
    const hasPaymentChange =
      body.payment_status !== undefined ||
      body.amount_paid !== undefined ||
      confirmedFee !== undefined ||
      body.delivery_fee_confirmed !== undefined;
    let payment: Record<string, unknown> | null = null;
    if (hasPaymentChange) {
      const { data, error } = await db.rpc("update_order_payment", {
        p_id: id,
        p_amount_paid: body.amount_paid ?? null,
        p_payment_status: body.payment_status ?? null,
        p_confirmed_delivery_fee: confirmedFee ?? null,
        p_delivery_fee_confirmed: body.delivery_fee_confirmed ?? null,
      });
      if (error)
        return NextResponse.json({ error: error.message }, { status: 409 });
      payment = data;
    }
    const expectedTotal = body.grand_total ?? body.total;
    if (expectedTotal !== undefined) {
      const actual = Number(
        payment?.grand_total ?? before.grand_total ?? before.total,
      );
      if (Math.abs(actual - expectedTotal) > 0.005)
        return NextResponse.json(
          {
            error:
              "Order total is calculated from the subtotal and confirmed delivery fee and cannot be set directly",
          },
          { status: 409 },
        );
    }

    if (body.status !== undefined || body.notes !== undefined) {
      const changes: Record<string, unknown> = {};
      if (body.status !== undefined) changes.status = body.status;
      if (body.notes !== undefined) changes.notes = body.notes;
      await manualAction("orders", "update", changes, id);
    }
    if (body.status !== undefined && body.status !== before.status)
      await notifyOrderStatusChange(db, id, before.status);

    const { data: after } = await db
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    return NextResponse.json(after ?? payment ?? before);
  } catch (error) {
    return adminError(error);
  }
}

export async function DELETE() {
  return NextResponse.json(
    {
      error:
        "Keep order history for inventory and records. Cancel the order instead.",
    },
    { status: 405 },
  );
}
