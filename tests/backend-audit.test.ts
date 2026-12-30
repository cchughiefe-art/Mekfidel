import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PUBLIC_SETTINGS_COLUMNS,
  PUBLIC_SETTINGS_SELECT,
  PRIVATE_SETTINGS_COLUMNS,
} from "@/lib/site/settings-columns";
import {
  CHECKOUT_LIMITS,
  createOrderSchema,
  normalizeNigerianState,
} from "@/lib/utils/validators";
import {
  configuredChannels,
  sendOrderNotification,
  validateWebhookConfig,
} from "@/lib/notifications/order-notifications";
import { nextRetryDelayMs } from "@/lib/notifications/outbox";
import {
  dimensionsWithinCaps,
  imageDimensions,
  sanitiseFileName,
} from "@/lib/server/image-dimensions";
import { validateChanges } from "@/lib/ai-cms/resources";
import { verifyTurnstile } from "@/lib/server/api-helpers";

const validOrder = {
  customer_name: "Test Customer",
  customer_phone: "+2348031234567",
  customer_email: "test@example.com",
  customer_address: "12 Allen Avenue",
  state: "lagos",
  city: "Ikeja",
  payment_method: "bank_transfer",
  items: [
    {
      product_id: "10000000-0000-4000-8000-000000000001",
      quantity: 2,
      expected_price: 1000,
    },
  ],
};

describe("private settings columns", () => {
  it("never exposes private columns publicly", () => {
    for (const column of PRIVATE_SETTINGS_COLUMNS) {
      expect(PUBLIC_SETTINGS_COLUMNS).not.toContain(column);
      expect(PUBLIC_SETTINGS_SELECT).not.toContain(column);
    }
    expect(PUBLIC_SETTINGS_SELECT.split(",")).toEqual([
      ...PUBLIC_SETTINGS_COLUMNS,
    ]);
    expect(() =>
      validateChanges("settings", { bank_transfer_details: "x" }),
    ).toThrow();
  });
});

describe("checkout validation", () => {
  it("normalises Nigerian states and rejects others", () => {
    expect(normalizeNigerianState("lagos")).toBe("Lagos");
    expect(normalizeNigerianState("FCT")).toBe("Abuja");
    expect(normalizeNigerianState("Texas")).toBeNull();
    const parsed = createOrderSchema.parse(validOrder);
    expect(parsed.state).toBe("Lagos");
    expect(
      createOrderSchema.safeParse({ ...validOrder, state: "Texas" }).success,
    ).toBe(false);
  });

  it("enforces honeypot, line and unit caps", () => {
    expect(CHECKOUT_LIMITS.ip).toEqual({ limit: 5, seconds: 600 });
    expect(
      createOrderSchema.safeParse({ ...validOrder, website: "spam" })
        .success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({ ...validOrder, website: "" }).success,
    ).toBe(true);
    const tooManyUnits = {
      ...validOrder,
      items: [
        { ...validOrder.items[0], quantity: 100 },
        {
          ...validOrder.items[0],
          product_id: "10000000-0000-4000-8000-000000000002",
          quantity: 100,
        },
        {
          ...validOrder.items[0],
          product_id: "10000000-0000-4000-8000-000000000003",
          quantity: 1,
        },
      ],
    };
    expect(createOrderSchema.safeParse(tooManyUnits).success).toBe(false);
  });
});

describe("webhook validation", () => {
  it("requires secret, https and a public host", () => {
    expect(
      validateWebhookConfig({ webhookUrl: "https://example.com/hook" }),
    ).toContain("without ORDER_WEBHOOK_SECRET");
    expect(
      validateWebhookConfig({
        webhookUrl: "http://example.com/hook",
        webhookSecret: "s",
      }),
    ).toContain("https");
    for (const url of [
      "https://localhost/hook",
      "https://127.0.0.1/hook",
      "https://192.168.1.10/hook",
      "https://10.0.0.5/hook",
      "https://172.16.0.5/hook",
      "https://169.254.169.254/latest",
    ])
      expect(
        validateWebhookConfig({ webhookUrl: url, webhookSecret: "s" }),
      ).toContain("public host");
    expect(
      validateWebhookConfig({
        webhookUrl: "https://example.com/hook",
        webhookSecret: "s",
      }),
    ).toBeNull();
    expect(
      configuredChannels({ webhookUrl: "https://example.com/hook" }),
    ).toEqual([]);
  });

  it("never sends an unsigned webhook", async () => {
    const fetchImpl = vi.fn();
    const logger = { error: vi.fn(), warn: vi.fn() };
    const results = await sendOrderNotification(
      { type: "order.created", orderId: "o1", status: "pending" },
      {
        config: { webhookUrl: "https://example.com/hook" },
        channel: "webhook",
        fetchImpl: fetchImpl as unknown as typeof fetch,
        logger,
      },
    );
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(results[0].ok).toBe(false);
    expect(logger.error).toHaveBeenCalled();
  });
});

describe("notification outbox retry", () => {
  it("backs off exponentially with a cap", () => {
    expect(nextRetryDelayMs(1)).toBe(60_000);
    expect(nextRetryDelayMs(2)).toBe(120_000);
    expect(nextRetryDelayMs(3)).toBe(240_000);
    expect(nextRetryDelayMs(20)).toBe(60 * 60_000);
  });
});

describe("upload image dimensions", () => {
  it("parses PNG/JPEG/WebP headers and enforces caps", () => {
    const png = new Uint8Array(24);
    const view = new DataView(png.buffer);
    view.setUint32(16, 1200);
    view.setUint32(20, 800);
    expect(imageDimensions("image/png", png)).toEqual({
      width: 1200,
      height: 800,
    });
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x20, 0x05, 0x00,
    ]);
    expect(imageDimensions("image/jpeg", jpeg)).toEqual({
      width: 1280,
      height: 800,
    });
    const webp = new Uint8Array(30);
    webp.set([0x52, 0x49, 0x46, 0x46], 0);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    webp.set([0x56, 0x50, 0x38, 0x58], 12);
    webp[24] = 0xff;
    webp[25] = 0x03; // width-1 = 1023
    webp[27] = 0xff;
    webp[28] = 0x01; // height-1 = 511
    expect(imageDimensions("image/webp", webp)).toEqual({
      width: 1024,
      height: 512,
    });
    expect(dimensionsWithinCaps({ width: 8001, height: 10 })).toBe(false);
    expect(dimensionsWithinCaps({ width: 8000, height: 8000 })).toBe(false);
    expect(dimensionsWithinCaps({ width: 4000, height: 3000 })).toBe(true);
    expect(sanitiseFileName("../../etc/passwd?.png")).not.toContain("/");
    expect(sanitiseFileName("a".repeat(200)).length).toBeLessThanOrEqual(120);
  });
});

describe("settings and zone validation", () => {
  it("rejects duplicate zones/states and bad formats", () => {
    expect(() =>
      validateChanges("settings", {
        delivery_zones: [
          { name: "Lagos", states: ["Lagos"], fee: 100 },
          { name: "lagos", states: ["Ogun"], fee: 100 },
        ],
      }),
    ).toThrow("Duplicate delivery zone");
    expect(() =>
      validateChanges("settings", {
        delivery_zones: [
          { name: "A", states: ["Lagos"], fee: 100 },
          { name: "B", states: ["lagos"], fee: 100 },
        ],
      }),
    ).toThrow("more than one delivery zone");
    expect(() =>
      validateChanges("settings", { email: "not-an-email" }),
    ).toThrow("valid business email");
    expect(() =>
      validateChanges("settings", { whatsapp: "abc" }),
    ).toThrow("valid whatsapp");
    expect(() =>
      validateChanges("homepage_sections", {
        metadata: { cta: { button_url: "javascript:alert(1)" } },
      }),
    ).toThrow("safe URL");
  });
});

describe("turnstile", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("is disabled by default and enforced when configured", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    await expect(verifyTurnstile(undefined, "1.2.3.4")).resolves.toBe(true);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    await expect(verifyTurnstile(undefined, "1.2.3.4")).resolves.toBe(false);
    const okFetch = vi.fn(async () =>
      Response.json({ success: true }),
    ) as unknown as typeof fetch;
    await expect(verifyTurnstile("token", "1.2.3.4", okFetch)).resolves.toBe(
      true,
    );
  });
});
