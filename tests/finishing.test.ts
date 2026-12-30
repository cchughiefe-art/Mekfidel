import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  checkoutTotals,
  isPaymentMethod,
  parseDeliveryZones,
  quoteDelivery,
} from "@/lib/commerce/delivery";
import {
  buildWebhookPayload,
  configuredChannels,
  formatOrderNotification,
  mergeNotificationSettings,
  notificationConfigFromEnv,
  sendOrderNotification,
  signWebhookBody,
  type OrderNotificationEvent,
} from "@/lib/notifications/order-notifications";
import {
  displayPhone,
  isUsablePhone,
  normalizePhoneDigits,
  orderConfirmationLink,
  orderConfirmationMessage,
  telLink,
  whatsappLink,
} from "@/lib/site/contact";
import {
  FALLBACK_SETTINGS,
  mergeSettings,
  safePublicQuery,
} from "@/lib/supabase/public";

describe("contact helpers", () => {
  it("treats the old placeholder as not configured", () => {
    expect(normalizePhoneDigits("2348000000000")).toBeNull();
    expect(normalizePhoneDigits("+234 800 000 0000")).toBeNull();
    expect(normalizePhoneDigits("08000000000")).toBeNull();
    expect(normalizePhoneDigits("0000000000")).toBeNull();
    expect(normalizePhoneDigits("123")).toBeNull();
    expect(normalizePhoneDigits(null)).toBeNull();
    expect(isUsablePhone("2348000000000")).toBe(false);
    expect(whatsappLink("2348000000000")).toBeNull();
    expect(telLink("2348000000000")).toBeNull();
    expect(displayPhone("2348000000000")).toBeNull();
  });

  it("normalises Nigerian local format and builds links", () => {
    expect(normalizePhoneDigits("0803 123 4567")).toBe("2348031234567");
    expect(normalizePhoneDigits("+234 803 123 4567")).toBe("2348031234567");
    expect(whatsappLink("08031234567")).toBe("https://wa.me/2348031234567");
    expect(whatsappLink("08031234567", "Hello there")).toBe(
      "https://wa.me/2348031234567?text=Hello%20there",
    );
    expect(telLink("08031234567")).toBe("tel:+2348031234567");
    expect(displayPhone("08031234567")).toBe("+234 803 123 4567");
  });

  it("builds a prefilled order-confirmation WhatsApp link", () => {
    const order = {
      id: "order-123",
      subtotal: 50000,
      deliveryFee: 2500,
      deliveryFeeConfirmed: true,
      grandTotal: 52500,
      paymentMethod: "bank_transfer",
      items: [{ name: "iPhone 12 screen", quantity: 1 }],
    };
    const message = orderConfirmationMessage(order);
    expect(message).toContain("Order reference: order-123");
    expect(message).toContain("- 1 x iPhone 12 screen");
    expect(message).toContain("Preferred payment: bank transfer");
    const link = orderConfirmationLink("08031234567", order);
    expect(link).toContain("https://wa.me/2348031234567?text=");
    expect(decodeURIComponent(link!.split("text=")[1])).toBe(message);
    // No real number configured -> no link at all.
    expect(orderConfirmationLink("2348000000000", order)).toBeNull();
    expect(orderConfirmationLink(null, order)).toBeNull();
  });
});

describe("delivery zones and checkout totals", () => {
  const zones = parseDeliveryZones([
    { name: "Lagos", states: ["Lagos"], fee: 2500 },
    { name: "Nationwide", states: ["*"], fee: 6000 },
    { name: "Broken", states: [], fee: -1 },
    "nonsense",
  ]);

  it("parses only valid zones", () => {
    expect(zones).toHaveLength(2);
    expect(parseDeliveryZones("not json")).toEqual([]);
    expect(parseDeliveryZones(null)).toEqual([]);
    expect(
      parseDeliveryZones('[{"name":"Abuja","states":["FCT"],"fee":4000}]'),
    ).toEqual([{ name: "Abuja", states: ["FCT"], fee: 4000 }]);
  });

  it("quotes exact state first, then nationwide fallback", () => {
    expect(quoteDelivery(zones, "lagos")).toEqual({
      zoneName: "Lagos",
      fee: 2500,
      confirmed: true,
    });
    expect(quoteDelivery(zones, "Kano")).toEqual({
      zoneName: "Nationwide",
      fee: 6000,
      confirmed: true,
    });
  });

  it("never silently zeroes an unconfirmed fee", () => {
    const noFallback = zones.filter((z) => z.name === "Lagos");
    const quote = quoteDelivery(noFallback, "Kano");
    expect(quote).toEqual({ zoneName: null, fee: null, confirmed: false });
    expect(quoteDelivery([], "Lagos").confirmed).toBe(false);
    const totals = checkoutTotals(50000, quote);
    expect(totals.deliveryFee).toBeNull();
    expect(totals.deliveryConfirmed).toBe(false);
    expect(totals.grandTotal).toBe(50000);
  });

  it("adds a confirmed fee to the grand total", () => {
    const totals = checkoutTotals(50000, quoteDelivery(zones, "Lagos"));
    expect(totals).toEqual({
      subtotal: 50000,
      deliveryFee: 2500,
      deliveryConfirmed: true,
      grandTotal: 52500,
    });
  });

  it("validates payment methods", () => {
    expect(isPaymentMethod("bank_transfer")).toBe(true);
    expect(isPaymentMethod("cash_on_delivery")).toBe(true);
    expect(isPaymentMethod("pay_on_confirmation")).toBe(true);
    expect(isPaymentMethod("card")).toBe(false);
    expect(isPaymentMethod(undefined)).toBe(false);
  });
});

const event: OrderNotificationEvent = {
  type: "order.created",
  orderId: "order-123",
  status: "pending",
  customerName: "Test Customer",
  customerPhone: "+2348031234567",
  customerAddress: "12 Allen Avenue, off Toyin Street",
  state: "Lagos",
  city: "Ikeja",
  subtotal: 50000,
  deliveryFee: 2500,
  deliveryFeeConfirmed: true,
  grandTotal: 52500,
  paymentMethod: "bank_transfer",
  items: [{ name: "iPhone 12 screen", quantity: 1, price: 50000 }],
};

describe("order notifications", () => {
  it("is a graceful no-op when nothing is configured", async () => {
    const fetchImpl = vi.fn();
    const results = await sendOrderNotification(event, {
      config: {},
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(results).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(configuredChannels({})).toEqual([]);
    expect(notificationConfigFromEnv({})).toEqual({
      webhookUrl: undefined,
      webhookSecret: undefined,
      telegramBotToken: undefined,
      telegramChatId: undefined,
      resendApiKey: undefined,
      notificationEmail: undefined,
      resendFromEmail: undefined,
    });
  });

  it("admin settings override env notification destinations", () => {
    const merged = mergeNotificationSettings(
      { notificationEmail: "env@example.com", telegramChatId: "111" },
      { notification_email: "shop@example.com", telegram_chat_id: "222" },
    );
    expect(merged.notificationEmail).toBe("shop@example.com");
    expect(merged.telegramChatId).toBe("222");
    const untouched = mergeNotificationSettings(
      { notificationEmail: "env@example.com" },
      { notification_email: "  ", telegram_chat_id: null },
    );
    expect(untouched.notificationEmail).toBe("env@example.com");
  });

  it("signs webhook bodies with HMAC-SHA256", () => {
    const body = JSON.stringify(buildWebhookPayload(event));
    const expected =
      "sha256=" +
      createHmac("sha256", "test-secret").update(body).digest("hex");
    expect(signWebhookBody(body, "test-secret")).toBe(expected);
    const payload = buildWebhookPayload(event) as Record<string, unknown>;
    expect(payload.event).toBe("order.created");
    expect(JSON.stringify(payload)).toContain("order-123");
    expect(JSON.stringify(payload)).toContain(
      "12 Allen Avenue, off Toyin Street",
    );
  });

  it("includes the full street address in the notification text", () => {
    const { text } = formatOrderNotification(event);
    expect(text).toContain(
      "Delivery to: 12 Allen Avenue, off Toyin Street, Ikeja, Lagos",
    );
  });

  it("posts to webhook, telegram and resend with the right shapes", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response("{}", { status: 200 });
    });
    const results = await sendOrderNotification(event, {
      config: {
        webhookUrl: "https://example.com/hook",
        webhookSecret: "test-secret",
        telegramBotToken: "bot-token",
        telegramChatId: "12345",
        resendApiKey: "re_test",
        notificationEmail: "shop@example.com",
        resendFromEmail: "orders@example.com",
      },
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(results.map((r) => r.channel).sort()).toEqual([
      "email",
      "telegram",
      "webhook",
    ]);
    expect(results.every((r) => r.ok)).toBe(true);

    const webhook = calls.find((c) => c.url === "https://example.com/hook")!;
    const headers = webhook.init.headers as Record<string, string>;
    expect(headers["x-mekfidel-signature"]).toBe(
      signWebhookBody(String(webhook.init.body), "test-secret"),
    );

    const telegram = calls.find((c) => c.url.includes("api.telegram.org"))!;
    expect(telegram.url).toContain("botbot-token/sendMessage");
    expect(JSON.parse(String(telegram.init.body)).chat_id).toBe("12345");
    expect(JSON.parse(String(telegram.init.body)).text).toContain(
      "12 Allen Avenue, off Toyin Street",
    );

    const email = calls.find((c) => c.url.includes("api.resend.com"))!;
    const emailBody = JSON.parse(String(email.init.body));
    expect(emailBody.to).toEqual(["shop@example.com"]);
    expect(emailBody.from).toBe("orders@example.com");
    expect(emailBody.text).toContain("12 Allen Avenue, off Toyin Street");
  });

  it("never throws when channels fail", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });
    const logger = { error: vi.fn(), warn: vi.fn() };
    const results = await sendOrderNotification(event, {
      config: {
        webhookUrl: "https://example.com/hook",
        webhookSecret: "test-secret",
      },
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger,
    });
    expect(results).toHaveLength(1);
    expect(results[0].ok).toBe(false);
  });
});

describe("public-page fallback behaviour", () => {
  it("converts query errors into unavailable + fallback", async () => {
    const result = await safePublicQuery(
      Promise.resolve({ data: null, error: new Error("paused") }),
      [] as string[],
    );
    expect(result).toEqual({ data: [], unavailable: true });
  });

  it("converts rejections and timeouts into unavailable + fallback", async () => {
    const rejected = await safePublicQuery(
      Promise.reject(new Error("fetch failed")),
      "fallback",
    );
    expect(rejected).toEqual({ data: "fallback", unavailable: true });

    const timedOut = await safePublicQuery(
      new Promise<{ data: string; error: null }>(() => {}),
      "fallback",
      10,
    );
    expect(timedOut).toEqual({ data: "fallback", unavailable: true });
  });

  it("treats null data with no error as genuine not-found, not outage", async () => {
    const result = await safePublicQuery(
      Promise.resolve({ data: null, error: null }),
      null as string | null,
    );
    expect(result).toEqual({ data: null, unavailable: false });
  });

  it("fallback settings carry no invented contact details", () => {
    expect(FALLBACK_SETTINGS.phone).toBeNull();
    expect(FALLBACK_SETTINGS.whatsapp).toBeNull();
    expect(FALLBACK_SETTINGS.email).toBeNull();
    expect("bank_transfer_details" in FALLBACK_SETTINGS).toBe(false);
    expect(FALLBACK_SETTINGS.company_name).toBeTruthy();
  });

  it("mergeSettings strips placeholder numbers and keeps real ones", () => {
    const placeholder = mergeSettings({
      phone: "+2348000000000",
      whatsapp: "2348000000000",
      company_name: "Mekfidel",
    });
    expect(placeholder.phone).toBeNull();
    expect(placeholder.whatsapp).toBeNull();

    const real = mergeSettings({
      phone: "0803 123 4567",
      whatsapp: "08031234567",
      returns_window_days: 14,
    });
    expect(real.phone).toBe("+2348031234567");
    expect(real.whatsapp).toBe("2348031234567");
    expect(real.returns_window_days).toBe(14);

    expect(mergeSettings(null).isFallback).toBe(true);
  });
});
