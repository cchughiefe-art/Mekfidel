import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createOrderSchema } from "@/lib/utils/validators";
import {
  mergeNotificationSettings,
  notificationConfigFromEnv,
  sendOrderNotification,
} from "@/lib/notifications/order-notifications";
export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") || 0) > 30000)
      return NextResponse.json(
        { error: "Order is too large" },
        { status: 413 },
      );
    const text = await request.text();
    if (text.length > 30000)
      return NextResponse.json(
        { error: "Order is too large" },
        { status: 413 },
      );
    const parsed = createOrderSchema.safeParse(JSON.parse(text));
    if (!parsed.success)
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order" },
        { status: 400 },
      );
    const key = request.headers.get("idempotency-key");
    if (
      !key ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        key,
      )
    )
      return NextResponse.json(
        { error: "A valid order reference is required" },
        { status: 400 },
      );
    const supabase = createServiceRoleClient();
    // Vercel supplies this header; do not use user-controlled forwarding chains as identities.
    const ip =
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0] || "local";
    const digest = createHash("sha256")
      .update(`${process.env.SUPABASE_SERVICE_ROLE_KEY}:checkout:${ip}`)
      .digest("hex");
    const { data: allowed, error: limitError } = await supabase.rpc(
      "consume_request_limit",
      { p_key: digest, p_limit: 10, p_seconds: 600 },
    );
    if (limitError) throw new Error("Order service is temporarily unavailable");
    if (!allowed)
      return NextResponse.json(
        { error: "Too many order attempts. Please wait a few minutes." },
        { status: 429, headers: { "Retry-After": "600" } },
      );
    const { data: order, error } = await supabase.rpc("create_checkout", {
      p_body: parsed.data,
      p_key: key,
    });
    if (error)
      return NextResponse.json({ error: error.message }, { status: 409 });
    // Notify the shop after the order is committed. Idempotent replays
    // (created === false) do not re-notify. Notification failures are
    // logged inside the module and never fail checkout.
    if (order && order.created !== false) {
      const itemIds = parsed.data.items.map((item) => item.product_id);
      const { data: products } = await supabase
        .from("products")
        .select("id,name")
        .in("id", itemIds);
      const names = new Map(
        (products || []).map((product) => [product.id, product.name]),
      );
      const { data: notifySettings } = await supabase
        .from("settings")
        .select("notification_email,telegram_chat_id")
        .limit(1)
        .maybeSingle();
      await sendOrderNotification(
        {
          type: "order.created",
          orderId: order.id,
          status: order.status || "pending",
          customerName: parsed.data.customer_name,
          customerPhone: parsed.data.customer_phone,
          customerEmail: parsed.data.customer_email,
          customerAddress: parsed.data.customer_address,
          state: parsed.data.state,
          city: parsed.data.city,
          subtotal: order.subtotal ?? null,
          deliveryFee: order.delivery_fee ?? null,
          deliveryFeeConfirmed: order.delivery_fee_confirmed ?? null,
          grandTotal: order.grand_total ?? order.total ?? null,
          paymentMethod: order.payment_method ?? parsed.data.payment_method,
          items: parsed.data.items.map((item) => ({
            name: names.get(item.product_id) || item.product_id,
            quantity: item.quantity,
            price: item.expected_price,
          })),
        },
        {
          config: mergeNotificationSettings(
            notificationConfigFromEnv(),
            notifySettings,
          ),
        },
      ).catch(() => undefined);
    }
    return NextResponse.json({ success: true, order });
  } catch (error) {
    if (error instanceof SyntaxError)
      return NextResponse.json(
        { error: "Invalid order JSON" },
        { status: 400 },
      );
    console.error(
      "Checkout failed",
      error instanceof Error ? error.name : "unknown",
    );
    return NextResponse.json(
      { error: "Could not submit your request. Please try again." },
      { status: 503 },
    );
  }
}
