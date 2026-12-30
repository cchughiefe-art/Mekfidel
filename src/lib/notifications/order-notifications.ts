import "server-only";
import { createHmac } from "node:crypto";

/**
 * Outbound order notifications (MKF-014).
 *
 * Channels are env-configured and every channel is optional. With nothing
 * configured this is a graceful no-op. Notifications are fire-and-forget from
 * the caller's perspective: they run after the order is committed, each send
 * has a short timeout, and failures are logged — never thrown — so checkout
 * and admin status changes cannot fail or hang because a notifier is down.
 *
 * Env vars (server only, never NEXT_PUBLIC_):
 *   ORDER_WEBHOOK_URL        generic webhook endpoint (POST JSON, https only)
 *   ORDER_WEBHOOK_SECRET     required with the URL; signs body as
 *                            x-mekfidel-signature: sha256=<hmac hex>.
 *                            A URL without a secret is never sent unsigned.
 *   TELEGRAM_BOT_TOKEN       Telegram bot token from @BotFather
 *   TELEGRAM_CHAT_ID         chat/channel id that receives alerts
 *   RESEND_API_KEY           Resend API key
 *   ORDER_NOTIFICATION_EMAIL inbox that receives order emails
 *   RESEND_FROM_EMAIL        verified sender, e.g. orders@mekfidel.example
 */

export type OrderNotificationEventType = "order.created" | "order.status_changed";

export interface OrderNotificationEvent {
  type: OrderNotificationEventType;
  /** Stable id for deduplication / idempotency keys. Generated if absent. */
  eventId?: string;
  /** ISO timestamp the event occurred. Generated if absent. */
  occurredAt?: string;
  orderId: string;
  status: string;
  previousStatus?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerAddress?: string | null;
  state?: string | null;
  city?: string | null;
  subtotal?: number | null;
  deliveryFee?: number | null;
  deliveryFeeConfirmed?: boolean | null;
  grandTotal?: number | null;
  paymentMethod?: string | null;
  items?: Array<{ name: string; quantity: number; price?: number }> | null;
  createdAt?: string | null;
}

export interface NotificationConfig {
  webhookUrl?: string;
  webhookSecret?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  resendApiKey?: string;
  notificationEmail?: string;
  resendFromEmail?: string;
}

export function notificationConfigFromEnv(
  env: Record<string, string | undefined> = process.env,
): NotificationConfig {
  const clean = (value: string | undefined) => value?.trim() || undefined;
  return {
    webhookUrl: clean(env.ORDER_WEBHOOK_URL),
    webhookSecret: clean(env.ORDER_WEBHOOK_SECRET),
    telegramBotToken: clean(env.TELEGRAM_BOT_TOKEN),
    telegramChatId: clean(env.TELEGRAM_CHAT_ID),
    resendApiKey: clean(env.RESEND_API_KEY),
    notificationEmail: clean(env.ORDER_NOTIFICATION_EMAIL),
    resendFromEmail: clean(env.RESEND_FROM_EMAIL),
  };
}

/** Admin-editable destinations (Business settings) override env defaults.
 * Secrets (tokens/keys/webhook) always stay in environment variables. */
export function mergeNotificationSettings(
  config: NotificationConfig,
  settings?: {
    notification_email?: string | null;
    telegram_chat_id?: string | null;
  } | null,
): NotificationConfig {
  if (!settings) return config;
  return {
    ...config,
    notificationEmail:
      settings.notification_email?.trim() || config.notificationEmail,
    telegramChatId:
      settings.telegram_chat_id?.trim() || config.telegramChatId,
  };
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "::1" ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") && host.includes(":") ||
    host.startsWith("fd") && host.includes(":")
  )
    return true;
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  return false;
}

/**
 * A webhook is only usable with a signing secret, an https URL and a public
 * host. Returns an error string, or null when the webhook may be sent.
 * (DNS rebinding cannot be fully prevented here; the secret signature and
 * https requirement are the primary controls.)
 */
export function validateWebhookConfig(
  config: NotificationConfig,
): string | null {
  if (!config.webhookUrl) return null;
  if (!config.webhookSecret)
    return "ORDER_WEBHOOK_URL is set without ORDER_WEBHOOK_SECRET; refusing to send an unsigned webhook";
  let url: URL;
  try {
    url = new URL(config.webhookUrl);
  } catch {
    return "ORDER_WEBHOOK_URL is not a valid URL";
  }
  if (url.protocol !== "https:")
    return "ORDER_WEBHOOK_URL must use https";
  if (url.username || url.password)
    return "ORDER_WEBHOOK_URL must not contain credentials";
  if (isPrivateHost(url.hostname))
    return "ORDER_WEBHOOK_URL must point to a public host";
  return null;
}

export function configuredChannels(config: NotificationConfig): string[] {
  const channels: string[] = [];
  if (config.webhookUrl && !validateWebhookConfig(config))
    channels.push("webhook");
  if (config.telegramBotToken && config.telegramChatId)
    channels.push("telegram");
  if (config.resendApiKey && config.notificationEmail && config.resendFromEmail)
    channels.push("email");
  return channels;
}

const money = (value: number) =>
  `NGN ${value.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

export function formatOrderNotification(event: OrderNotificationEvent): {
  subject: string;
  text: string;
} {
  const heading =
    event.type === "order.created"
      ? "New Mekfidel order request"
      : `Mekfidel order ${event.status}`;
  const lines = [heading, `Reference: ${event.orderId}`];
  if (event.eventId) lines.push(`Event: ${event.eventId}`);
  if (event.occurredAt) lines.push(`Time: ${event.occurredAt}`);
  if (event.previousStatus && event.previousStatus !== event.status)
    lines.push(`Status: ${event.previousStatus} -> ${event.status}`);
  else lines.push(`Status: ${event.status}`);
  if (event.customerName) lines.push(`Customer: ${event.customerName}`);
  if (event.customerPhone) lines.push(`Phone: ${event.customerPhone}`);
  if (event.customerEmail) lines.push(`Email: ${event.customerEmail}`);
  const place = [event.customerAddress, event.city, event.state]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
  if (place) lines.push(`Delivery to: ${place}`);
  if (event.items && event.items.length > 0) {
    lines.push(
      "Items:",
      ...event.items.map(
        (item) =>
          `- ${item.quantity} x ${item.name}` +
          (typeof item.price === "number" ? ` (${money(item.price)})` : ""),
      ),
    );
  }
  if (typeof event.subtotal === "number")
    lines.push(`Subtotal: ${money(event.subtotal)}`);
  if (typeof event.deliveryFee === "number")
    lines.push(
      `Delivery: ${money(event.deliveryFee)}` +
        (event.deliveryFeeConfirmed ? "" : " (to confirm)"),
    );
  else if (event.deliveryFeeConfirmed === false)
    lines.push("Delivery: to confirm with customer");
  if (typeof event.grandTotal === "number")
    lines.push(`Total: ${money(event.grandTotal)}`);
  if (event.paymentMethod)
    lines.push(`Payment: ${event.paymentMethod.replace(/_/g, " ")}`);
  return { subject: `${heading} (${event.orderId})`, text: lines.join("\n") };
}

export function withEventIdentity(
  event: OrderNotificationEvent,
): OrderNotificationEvent & { eventId: string; occurredAt: string } {
  return {
    ...event,
    eventId: event.eventId || crypto.randomUUID(),
    occurredAt: event.occurredAt || new Date().toISOString(),
  };
}

export function buildWebhookPayload(event: OrderNotificationEvent) {
  const identified = withEventIdentity(event);
  return {
    event: identified.type,
    event_id: identified.eventId,
    occurred_at: identified.occurredAt,
    order: {
      id: identified.orderId,
      status: identified.status,
      previous_status: identified.previousStatus ?? null,
      customer_name: identified.customerName ?? null,
      customer_phone: identified.customerPhone ?? null,
      customer_email: identified.customerEmail ?? null,
      customer_address: identified.customerAddress ?? null,
      state: identified.state ?? null,
      city: identified.city ?? null,
      subtotal: identified.subtotal ?? null,
      delivery_fee: identified.deliveryFee ?? null,
      delivery_fee_confirmed: identified.deliveryFeeConfirmed ?? null,
      grand_total: identified.grandTotal ?? null,
      payment_method: identified.paymentMethod ?? null,
      items: identified.items ?? [],
      created_at: identified.createdAt ?? null,
    },
  };
}

export function signWebhookBody(body: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

type FetchLike = typeof fetch;

async function postJson(
  fetchImpl: FetchLike,
  url: string,
  body: unknown,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
      redirect: "error",
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(`notification endpoint returned ${response.status}`);
  } finally {
    clearTimeout(timer);
  }
}

export interface NotificationResult {
  channel: string;
  ok: boolean;
  error?: string;
}

/**
 * Send to every configured channel. Resolves with per-channel results and
 * never rejects. `fetchImpl`/`timeoutMs` are injectable for tests.
 */
export async function sendOrderNotification(
  event: OrderNotificationEvent,
  options: {
    config?: NotificationConfig;
    fetchImpl?: FetchLike;
    timeoutMs?: number;
    logger?: Pick<Console, "error" | "warn">;
    /** Send only this channel (used by the notification outbox). */
    channel?: string;
  } = {},
): Promise<NotificationResult[]> {
  const config = options.config ?? notificationConfigFromEnv();
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 4000;
  const logger = options.logger ?? console;
  const identified = withEventIdentity(event);
  const webhookError = validateWebhookConfig(config);
  if (webhookError && (!options.channel || options.channel === "webhook")) {
    logger.error(`Order notification via webhook skipped: ${webhookError}`);
    if (options.channel === "webhook")
      return [{ channel: "webhook", ok: false, error: webhookError }];
  }
  const channels = configuredChannels(config).filter(
    (channel) => !options.channel || channel === options.channel,
  );
  if (channels.length === 0) return [];

  const { subject, text } = formatOrderNotification(identified);
  const jobs: Array<{ channel: string; run: () => Promise<void> }> = [];

  if (config.webhookUrl && channels.includes("webhook")) {
    const body = JSON.stringify(buildWebhookPayload(identified));
    jobs.push({
      channel: "webhook",
      run: () =>
        postJson(
          fetchImpl,
          config.webhookUrl!,
          body,
          {
            "x-mekfidel-event-id": identified.eventId,
            ...(config.webhookSecret
              ? {
                  "x-mekfidel-signature": signWebhookBody(
                    body,
                    config.webhookSecret,
                  ),
                }
              : {}),
          },
          timeoutMs,
        ),
    });
  }
  if (
    config.telegramBotToken &&
    config.telegramChatId &&
    channels.includes("telegram")
  ) {
    jobs.push({
      channel: "telegram",
      run: () =>
        postJson(
          fetchImpl,
          `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`,
          { chat_id: config.telegramChatId, text },
          {},
          timeoutMs,
        ),
    });
  }
  if (
    config.resendApiKey &&
    config.notificationEmail &&
    config.resendFromEmail &&
    channels.includes("email")
  ) {
    jobs.push({
      channel: "email",
      run: () =>
        postJson(
          fetchImpl,
          "https://api.resend.com/emails",
          {
            from: config.resendFromEmail,
            to: [config.notificationEmail],
            subject,
            text,
          },
          {
            authorization: `Bearer ${config.resendApiKey}`,
            "idempotency-key": identified.eventId,
          },
          timeoutMs,
        ),
    });
  }

  const settled = await Promise.allSettled(jobs.map((job) => job.run()));
  return settled.map((result, index) => {
    const channel = jobs[index].channel;
    if (result.status === "fulfilled") return { channel, ok: true };
    const message =
      result.reason instanceof Error ? result.reason.message : "unknown error";
    logger.error(`Order notification via ${channel} failed: ${message}`);
    return { channel, ok: false, error: message };
  });
}
