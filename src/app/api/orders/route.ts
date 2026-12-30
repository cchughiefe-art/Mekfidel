import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { CHECKOUT_LIMITS, createOrderSchema } from "@/lib/utils/validators";
import {
  mergeNotificationSettings,
  notificationConfigFromEnv,
} from "@/lib/notifications/order-notifications";
import { enqueueOrderNotification } from "@/lib/notifications/outbox";
import {
  clientIp,
  consumeLimit,
  tooManyRequests,
  verifyTurnstile,
} from "@/lib/server/api-helpers";

const SAFE_CHECKOUT_ERRORS = [
  "A product is no longer available",
  "does not have enough stock",
  "Prices changed. Refresh your cart before submitting",
  "Invalid payment method",
  "Choose a Nigerian state",
  "Invalid cart",
  "Invalid combined quantity",
  "Orders are limited to 200 items",
  "Order reference belongs to another request",
];

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") || 0) > 30000)
      return NextResponse.json({ error: "Order is too large" }, { status: 413 });
    const text = await request.text();
    if (text.length > 30000)
      return NextResponse.json({ error: "Order is too large" }, { status: 413 });
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Invalid order JSON" }, { status: 400 });
    }
    const parsed = createOrderSchema.safeParse(json);
    if (!parsed.success)
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order" },
        { status: 400 },
      );
    const key = request.headers.get("idempotency-key");
    if (
      !key ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)
    )
      return NextResponse.json(
        { error: "A valid order reference is required" },
        { status: 400 },
      );
    const ip = clientIp(request);
    if (!(await verifyTurnstile(parsed.data.turnstile_token, ip)))
      return NextResponse.json(
        { error: "Verification failed. Please try again." },
        { status: 400 },
      );
    const supabase = createServiceRoleClient();
    const limits: Array<[string, string, { limit: number; seconds: number }]> = [
      ["checkout-ip", ip, CHECKOUT_LIMITS.ip],
      ["checkout-email", parsed.data.customer_email, CHECKOUT_LIMITS.email],
      [
        "checkout-phone",
        parsed.data.customer_phone.replace(/[^0-9]/g, ""),
        CHECKOUT_LIMITS.phone,
      ],
    ];
    for (const [scope, identity, limit] of limits) {
      const allowed = await consumeLimit(
        supabase,
        scope,
        identity,
        limit.limit,
        limit.seconds,
      ).catch(() => null);
      if (allowed === null)
        return NextResponse.json(
          { error: "Order service is temporarily unavailable" },
          { status: 503 },
        );
      if (!allowed)
        return tooManyRequests(
          limit.seconds,
          "Too many order attempts. Please wait a few minutes.",
        );
    }
    // Honeypot/Turnstile fields are not part of the stored order body, so
    // idempotency fingerprints stay stable across verification retries.
    const orderBody: Record<string, unknown> = { ...parsed.data };
    delete orderBody.website;
    delete orderBody.turnstile_token;
    const { data: order, error } = await supabase.rpc("create_checkout", {
      p_body: orderBody,
      p_key: key,
    });
    if (error) {
      const safe = SAFE_CHECKOUT_ERRORS.find((message) =>
        error.message?.includes(message),
      );
      return NextResponse.json(
        { error: safe || "Could not submit your order. Please try again." },
        { status: safe ? 409 : 503 },
      );
    }
    // Bank details are private settings: returned server-side only to this
    // customer, only when they chose bank transfer. Never in public settings.
    let bankTransferDetails: string | null = null;
    if (order?.payment_method === "bank_transfer") {
      const { data: privateSettings } = await supabase
        .from("settings")
        .select("bank_transfer_details")
        .limit(1)
        .maybeSingle();
      bankTransferDetails =
        privateSettings?.bank_transfer_details?.trim() || null;
    }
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
      await enqueueOrderNotification(
        supabase,
        {
          type: "order.created",
          eventId: `order.created:${order.id}`,
          occurredAt: new Date().toISOString(),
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
        mergeNotificationSettings(
          notificationConfigFromEnv(),
          notifySettings,
        ),
      ).catch(() => undefined);
    }
    return NextResponse.json({
      success: true,
      order: { ...order, bank_transfer_details: bankTransferDetails },
    });
  } catch (error) {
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
