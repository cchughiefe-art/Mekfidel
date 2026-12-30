import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  configuredChannels,
  mergeNotificationSettings,
  notificationConfigFromEnv,
  sendOrderNotification,
  validateWebhookConfig,
  withEventIdentity,
  type NotificationConfig,
  type OrderNotificationEvent,
} from "./order-notifications";

/**
 * Durable notification outbox (notification_outbox table, service-role only).
 * Events are enqueued per channel, attempted immediately, and retried by
 * POST /api/cron/notifications with exponential backoff (max 5 attempts).
 * If the table is missing (migration not applied yet) we fall back to a
 * direct send so notifications are not silently lost.
 */

export const MAX_NOTIFICATION_ATTEMPTS = 5;

/** Backoff after the given number of failed attempts: 1m, 2m, 4m, 8m, capped 60m. */
export function nextRetryDelayMs(failedAttempts: number): number {
  const minutes = Math.min(60, 2 ** Math.max(0, failedAttempts - 1));
  return minutes * 60 * 1000;
}

interface OutboxRow {
  id: string;
  event_id: string;
  order_id: string | null;
  channel: string;
  payload: {
    event: OrderNotificationEvent;
    destination?: {
      notificationEmail?: string;
      telegramChatId?: string;
    };
  };
  status: string;
  attempts: number;
}

async function loadConfig(
  db: SupabaseClient,
  destination?: OutboxRow["payload"]["destination"],
): Promise<NotificationConfig> {
  let config = notificationConfigFromEnv();
  if (destination?.notificationEmail || destination?.telegramChatId) {
    return {
      ...config,
      notificationEmail:
        destination.notificationEmail || config.notificationEmail,
      telegramChatId: destination.telegramChatId || config.telegramChatId,
    };
  }
  const { data } = await db
    .from("settings")
    .select("notification_email,telegram_chat_id")
    .limit(1)
    .maybeSingle();
  config = mergeNotificationSettings(config, data);
  return config;
}

export async function attemptOutboxRow(
  db: SupabaseClient,
  row: OutboxRow,
  config?: NotificationConfig,
): Promise<boolean> {
  // Claim the row so concurrent cron runs do not double-send.
  const { data: claimed } = await db
    .from("notification_outbox")
    .update({ status: "sending", updated_at: new Date().toISOString() })
    .eq("id", row.id)
    .eq("status", row.status)
    .select("id")
    .maybeSingle();
  if (!claimed) return false;

  const effectiveConfig =
    config ?? (await loadConfig(db, row.payload.destination));
  const [result] = await sendOrderNotification(row.payload.event, {
    config: effectiveConfig,
    channel: row.channel,
  });
  const attempts = row.attempts + 1;
  if (result?.ok) {
    await db
      .from("notification_outbox")
      .update({
        status: "sent",
        attempts,
        sent_at: new Date().toISOString(),
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    return true;
  }
  const exhausted = attempts >= MAX_NOTIFICATION_ATTEMPTS;
  await db
    .from("notification_outbox")
    .update({
      status: exhausted ? "failed" : "pending",
      attempts,
      next_attempt_at: new Date(
        Date.now() + nextRetryDelayMs(attempts),
      ).toISOString(),
      last_error: (result?.error || "Channel not configured").slice(0, 500),
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  return false;
}

/** Enqueue one row per configured channel and attempt each immediately. Never throws. */
export async function enqueueOrderNotification(
  db: SupabaseClient,
  event: OrderNotificationEvent,
  config?: NotificationConfig,
): Promise<void> {
  try {
    const identified = withEventIdentity(event);
    const effectiveConfig = config ?? (await loadConfig(db));
    const webhookError = validateWebhookConfig(effectiveConfig);
    if (webhookError)
      console.error(
        `Order notification via webhook skipped: ${webhookError}`,
      );
    const channels = configuredChannels(effectiveConfig);
    if (channels.length === 0) return;
    const payload = {
      event: identified,
      destination: {
        notificationEmail: effectiveConfig.notificationEmail,
        telegramChatId: effectiveConfig.telegramChatId,
      },
    };
    for (const channel of channels) {
      const { data, error } = await db
        .from("notification_outbox")
        .upsert(
          {
            event_id: `${identified.eventId}:${channel}`,
            order_id: identified.orderId,
            channel,
            payload,
            status: "pending",
            attempts: 0,
            next_attempt_at: new Date().toISOString(),
          },
          { onConflict: "event_id", ignoreDuplicates: true },
        )
        .select("id,event_id,order_id,channel,payload,status,attempts")
        .maybeSingle();
      if (error) throw error;
      if (data)
        await attemptOutboxRow(db, data as OutboxRow, effectiveConfig);
    }
  } catch (error) {
    // Outbox unavailable (e.g. migration pending): send directly rather
    // than losing the alert. Checkout/admin actions never fail on this.
    console.error(
      "Notification outbox unavailable, sending directly",
      error instanceof Error ? error.name : "unknown",
    );
    await sendOrderNotification(event, { config }).catch(() => undefined);
  }
}

/** Retry due outbox rows. Called by the notifications cron route. */
export async function processNotificationOutbox(
  db: SupabaseClient,
  limit = 20,
): Promise<{ processed: number; sent: number }> {
  const staleSending = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data, error } = await db
    .from("notification_outbox")
    .select("id,event_id,order_id,channel,payload,status,attempts")
    .or(
      `and(status.eq.pending,next_attempt_at.lte.${new Date().toISOString()}),and(status.eq.sending,updated_at.lt.${staleSending})`,
    )
    .order("next_attempt_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error("Notification outbox is unavailable");
  let sent = 0;
  for (const row of (data || []) as OutboxRow[]) {
    // Rows stuck in "sending" are reclaimed by resetting their claim state.
    const claimable =
      row.status === "sending" ? { ...row, status: "sending" } : row;
    if (await attemptOutboxRow(db, claimable)) sent += 1;
  }
  return { processed: data?.length || 0, sent };
}

const ORDER_NOTIFY_COLUMNS =
  "id,status,customer_name,customer_phone,customer_email,customer_address,state,city,subtotal,delivery_fee,delivery_fee_confirmed,grand_total,total,payment_method,created_at";

/**
 * Notify only when an order's status actually changed. Used by the orders
 * PATCH route, the admin actions route and AI apply/rollback.
 */
export async function notifyOrderStatusChange(
  db: SupabaseClient,
  orderId: string,
  previousStatus: string | null | undefined,
): Promise<boolean> {
  try {
    const { data: order } = await db
      .from("orders")
      .select(ORDER_NOTIFY_COLUMNS)
      .eq("id", orderId)
      .maybeSingle();
    if (!order || !previousStatus || order.status === previousStatus)
      return false;
    await enqueueOrderNotification(db, {
      type: "order.status_changed",
      eventId: `order.status_changed:${order.id}:${previousStatus}->${order.status}:${crypto.randomUUID()}`,
      occurredAt: new Date().toISOString(),
      orderId: order.id,
      status: order.status,
      previousStatus,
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
      createdAt: order.created_at ?? null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function fetchOrderStatuses(
  db: SupabaseClient,
  orderIds: string[],
): Promise<Map<string, string>> {
  const unique = [...new Set(orderIds)];
  if (!unique.length) return new Map();
  const { data } = await db
    .from("orders")
    .select("id,status")
    .in("id", unique);
  return new Map((data || []).map((row) => [row.id, row.status]));
}
