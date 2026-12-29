/**
 * Contact helpers.
 *
 * The shop's real phone/WhatsApp numbers live in the `settings` table and are
 * edited in Admin → Settings. Until void enters real numbers there, the site
 * must not link to a made-up number: the old placeholder 2348000000000 was
 * shipped in several CTAs and in the database defaults. These helpers treat
 * that placeholder (and any all-zeros / too-short value) as "not configured"
 * so callers can hide or disable the CTA instead.
 */

const PLACEHOLDER_DIGITS = new Set(["2348000000000", "8000000000"]);

/** Digits only, with a leading Nigerian country code normalised to 234. */
export function normalizePhoneDigits(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  // Local Nigerian format 0803… -> 234803…
  if (/^0[789]\d{9}$/.test(digits)) digits = `234${digits.slice(1)}`;
  if (digits.length < 10 || digits.length > 15) return null;
  if (/^(\d)\1+$/.test(digits)) return null;
  if (PLACEHOLDER_DIGITS.has(digits)) return null;
  // 234 followed by ten zeros / a long run of zeros is a placeholder.
  if (/^2340{7,}$/.test(digits)) return null;
  return digits;
}

export function isUsablePhone(value: unknown): boolean {
  return normalizePhoneDigits(value) !== null;
}

/** wa.me deep link, or null when no real WhatsApp number is configured. */
export function whatsappLink(
  number: unknown,
  message?: string,
): string | null {
  const digits = normalizePhoneDigits(number);
  if (!digits) return null;
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** tel: link, or null when no real phone number is configured. */
export function telLink(number: unknown): string | null {
  const digits = normalizePhoneDigits(number);
  return digits ? `tel:+${digits}` : null;
}

/** Human-readable +234 … grouping for display, or null if unusable. */
export function displayPhone(number: unknown): string | null {
  const digits = normalizePhoneDigits(number);
  if (!digits) return null;
  if (digits.startsWith("234") && digits.length === 13) {
    const rest = digits.slice(3);
    return `+234 ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`;
  }
  return `+${digits}`;
}

export interface OrderReceiptSummary {
  id: string;
  subtotal?: number | null;
  deliveryFee?: number | null;
  deliveryFeeConfirmed?: boolean | null;
  grandTotal?: number | null;
  total?: number | null;
  paymentMethod?: string | null;
  items?: Array<{ name: string; quantity: number }> | null;
}

/** Prefilled WhatsApp message a customer sends to confirm their order. */
export function orderConfirmationMessage(order: OrderReceiptSummary): string {
  const lines = [
    "Hello Mekfidel, I just placed an order request on your website and I want to confirm it.",
    `Order reference: ${order.id}`,
  ];
  if (order.items && order.items.length > 0) {
    lines.push(
      "Items:",
      ...order.items.map((item) => `- ${item.quantity} x ${item.name}`),
    );
  }
  const money = (value: number) =>
    `NGN ${value.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
  if (typeof order.subtotal === "number")
    lines.push(`Product subtotal: ${money(order.subtotal)}`);
  if (typeof order.deliveryFee === "number" && order.deliveryFeeConfirmed)
    lines.push(`Delivery: ${money(order.deliveryFee)}`);
  const grand = order.grandTotal ?? order.total;
  if (typeof grand === "number") lines.push(`Total: ${money(grand)}`);
  if (order.paymentMethod)
    lines.push(`Preferred payment: ${order.paymentMethod.replace(/_/g, " ")}`);
  lines.push("Please confirm availability, delivery and payment. Thank you.");
  return lines.join("\n");
}

export function orderConfirmationLink(
  whatsappNumber: unknown,
  order: OrderReceiptSummary,
): string | null {
  return whatsappLink(whatsappNumber, orderConfirmationMessage(order));
}
