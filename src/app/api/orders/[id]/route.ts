import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  mergeNotificationSettings,
  notificationConfigFromEnv,
  sendOrderNotification,
} from "@/lib/notifications/order-notifications";
const statusSchema = z.object({
  status: z.enum([
    "pending",
    "confirmed",
    "processing",
    "ready",
    "delivered",
    "cancelled",
  ]),
});
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    z.string().uuid().parse(id);
    const body = statusSchema.parse(await request.json());
    const result = await manualAction("orders", "update", body, id);
    // Best-effort shop alert; never fail the admin action on notifier errors.
    try {
      const supabase = createServiceRoleClient();
      const { data: order } = await supabase
        .from("orders")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (order) {
        const { data: notifySettings } = await supabase
          .from("settings")
          .select("notification_email,telegram_chat_id")
          .limit(1)
          .maybeSingle();
        await sendOrderNotification(
          {
            type: "order.status_changed",
            orderId: order.id,
            status: order.status || body.status,
            customerName: order.customer_name,
            customerPhone: order.customer_phone,
            customerEmail: order.customer_email,
            customerAddress: order.customer_address,
            state: order.state,
            city: order.city,
            subtotal: order.subtotal ?? null,
            deliveryFee: order.delivery_fee ?? null,
            deliveryFeeConfirmed: order.delivery_fee_confirmed ?? null,
            grandTotal: order.grand_total ?? order.total ?? null,
            paymentMethod: order.payment_method ?? null,
          },
          {
            config: mergeNotificationSettings(
              notificationConfigFromEnv(),
              notifySettings,
            ),
          },
        );
      }
    } catch {
      // Notification is optional; the status change already succeeded.
    }
    return NextResponse.json(result);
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
