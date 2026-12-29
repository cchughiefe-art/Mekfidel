/**
 * Delivery zones, fees and checkout totals.
 *
 * Zones are admin-configured in business settings (`settings.delivery_zones`)
 * as a JSON array: [{ "name": "Lagos", "states": ["Lagos"], "fee": 2500 },
 * { "name": "Nationwide", "states": ["*"], "fee": 6000 }].
 * The same matching rule is implemented in the create_checkout SQL function
 * (supabase/migrations/20261229000000_delivery_payment.sql) so the fee the
 * customer sees is the fee the server records. Keep the two in sync.
 *
 * When no zone matches, the fee is *unconfirmed* (null), not zero: the shop
 * confirms delivery cost before fulfilment, and the UI must say so.
 */

export interface DeliveryZone {
  name: string;
  states: string[];
  fee: number;
}

export const PAYMENT_METHODS = [
  "bank_transfer",
  "cash_on_delivery",
  "pay_on_confirmation",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: "Bank transfer",
  cash_on_delivery: "Cash on delivery",
  pay_on_confirmation: "Pay after the shop confirms",
};

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    typeof value === "string" &&
    (PAYMENT_METHODS as readonly string[]).includes(value)
  );
}

/** Parse/validate whatever is stored in settings.delivery_zones. */
export function parseDeliveryZones(value: unknown): DeliveryZone[] {
  let raw: unknown = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const zones: DeliveryZone[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const zone = entry as Record<string, unknown>;
    const name = typeof zone.name === "string" ? zone.name.trim() : "";
    const fee = Number(zone.fee);
    const states = Array.isArray(zone.states)
      ? zone.states
          .filter((state): state is string => typeof state === "string")
          .map((state) => state.trim())
          .filter(Boolean)
      : [];
    if (!name || !Number.isFinite(fee) || fee < 0 || states.length === 0)
      continue;
    zones.push({ name, states, fee: Math.round(fee * 100) / 100 });
  }
  return zones;
}

export interface DeliveryQuote {
  /** Matched zone name, or null when the shop must confirm the fee. */
  zoneName: string | null;
  /** Fee in NGN, or null when unconfirmed. Never silently zero. */
  fee: number | null;
  confirmed: boolean;
}

export function quoteDelivery(
  zones: DeliveryZone[],
  state: string | null | undefined,
): DeliveryQuote {
  const wanted = (state || "").trim().toLowerCase();
  if (wanted) {
    const exact = zones.find((zone) =>
      zone.states.some((candidate) => candidate.toLowerCase() === wanted),
    );
    if (exact)
      return { zoneName: exact.name, fee: exact.fee, confirmed: true };
  }
  const fallback = zones.find((zone) => zone.states.includes("*"));
  if (fallback)
    return { zoneName: fallback.name, fee: fallback.fee, confirmed: true };
  return { zoneName: null, fee: null, confirmed: false };
}

export interface CheckoutTotals {
  subtotal: number;
  deliveryFee: number | null;
  deliveryConfirmed: boolean;
  /** subtotal + confirmed fee; equals subtotal while fee is unconfirmed. */
  grandTotal: number;
}

export function checkoutTotals(
  subtotal: number,
  quote: DeliveryQuote,
): CheckoutTotals {
  const cleanSubtotal = Math.max(0, Math.round(subtotal * 100) / 100);
  const fee = quote.confirmed ? (quote.fee ?? 0) : null;
  return {
    subtotal: cleanSubtotal,
    deliveryFee: fee,
    deliveryConfirmed: quote.confirmed,
    grandTotal: Math.round((cleanSubtotal + (fee ?? 0)) * 100) / 100,
  };
}
