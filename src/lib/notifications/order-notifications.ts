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
 *   ORDER_WEBHOOK_URL        generic webhook endpoint (POST JSON)
 *   ORDER_WEBHOOK_SECRET     optional; signs body as
 *                            x-mekfidel-signature: sha256=<hmac hex>
 *   TELEGRAM_BOT_TOKEN       Telegram bot token from @BotFather
 *   TELEGRAM_CHAT_ID         chat/channel id that receives alerts
 *   RESEND_API_KEY           Resend API key
 *   ORDER_NOTIFICATION_EMAIL inbox that receives order emails
 *   RESEND_FROM_EMAIL        verified sender, e.g. orders@mekfidel.example
 */

export type OrderNotificationEventType = "order.created" | "order.status_changed";

export interface OrderNotificationEvent {
  type: OrderNotificationEventType;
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

export function configuredChannels(config: NotificationConfig): string[] {
  const channels: string[] = [];
  if (config.webhookUrl) channels.push("webhook");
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

export function buildWebhookPayload(event: OrderNotificationEvent) {
  return {
    event: event.type,
    order: {
      id: event.orderId,
      status: event.status,
      previous_status: event.previousStatus ?? null,
      customer_name: event.customerName ?? null,
      customer_phone: event.customerPhone ?? null,
      customer_email: event.customerEmail ?? null,
      customer_address: event.customerAddress ?? null,
      state: event.state ?? null,
      city: event.city ?? null,
      subtotal: event.subtotal ?? null,
      delivery_fee: event.deliveryFee ?? null,
      delivery_fee_confirmed: event.deliveryFeeConfirmed ?? null,
      grand_total: event.grandTotal ?? null,
      payment_method: event.paymentMethod ?? null,
      items: event.items ?? [],
      created_at: event.createdAt ?? null,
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
  } = {},
): Promise<NotificationResult[]> {
  const config = options.config ?? notificationConfigFromEnv();
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 4000;
  const logger = options.logger ?? console;
  const channels = configuredChannels(config);
  if (channels.length === 0) return [];

  const { subject, text } = formatOrderNotification(event);
  const jobs: Array<{ channel: string; run: () => Promise<void> }> = [];

  if (config.webhookUrl) {
    const body = JSON.stringify(buildWebhookPayload(event));
    jobs.push({
      channel: "webhook",
      run: () =>
        postJson(
          fetchImpl,
          config.webhookUrl!,
          body,
          config.webhookSecret
            ? { "x-mekfidel-signature": signWebhookBody(body, config.webhookSecret) }
            : {},
          timeoutMs,
        ),
    });
  }
  if (config.telegramBotToken && config.telegramChatId) {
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
  if (config.resendApiKey && config.notificationEmail && config.resendFromEmail) {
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
          { authorization: `Bearer ${config.resendApiKey}` },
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
