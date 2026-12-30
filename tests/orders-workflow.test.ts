import { describe, expect, it } from "vitest";
import {
  balanceDue,
  blockersForNext,
  canAdvance,
  confirmedDeliveryFee,
  grandTotal,
  isCashOnDelivery,
  nextStatus,
  pipelineSteps,
  quickActionLabel,
  telLink,
  whatsappLink,
  type WorkflowOrder,
} from "@/lib/orders/workflow";

function order(overrides: Partial<WorkflowOrder> = {}): WorkflowOrder {
  return {
    status: "pending",
    payment_status: "unpaid",
    payment_method: "pay_on_confirmation",
    amount_paid: 0,
    confirmed_delivery_fee: null,
    delivery_fee: 0,
    delivery_fee_confirmed: false,
    subtotal: 50_000,
    grand_total: 50_000,
    total: 50_000,
    ...overrides,
  };
}

const withFee = { confirmed_delivery_fee: 3_000, delivery_fee_confirmed: true };

describe("nextStatus / quickActionLabel", () => {
  it("walks the pipeline in order", () => {
    expect(nextStatus("pending")).toBe("confirmed");
    expect(nextStatus("confirmed")).toBe("processing");
    expect(nextStatus("processing")).toBe("ready");
    expect(nextStatus("ready")).toBe("delivered");
  });

  it("has no next step for delivered, cancelled or unknown statuses", () => {
    expect(nextStatus("delivered")).toBeNull();
    expect(nextStatus("cancelled")).toBeNull();
    expect(nextStatus("whatever")).toBeNull();
  });

  it("labels each one-click action in plain English", () => {
    expect(quickActionLabel("pending")).toBe("Confirm order");
    expect(quickActionLabel("confirmed")).toBe("Start processing");
    expect(quickActionLabel("processing")).toBe("Mark ready");
    expect(quickActionLabel("ready")).toBe("Mark delivered");
    expect(quickActionLabel("delivered")).toBeNull();
    expect(quickActionLabel("cancelled")).toBeNull();
  });
});

describe("pipelineSteps", () => {
  it("marks earlier steps done, the current step current, later upcoming", () => {
    expect(pipelineSteps("processing").map((s) => s.state)).toEqual([
      "done",
      "done",
      "current",
      "upcoming",
      "upcoming",
    ]);
    expect(pipelineSteps("pending").map((s) => s.state)).toEqual([
      "current",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
  });

  it("marks every step done once delivered", () => {
    expect(pipelineSteps("delivered").every((s) => s.state === "done")).toBe(true);
  });

  it("marks every step cancelled for a cancelled order", () => {
    expect(pipelineSteps("cancelled").every((s) => s.state === "cancelled")).toBe(
      true,
    );
  });
});

describe("fee, total and balance helpers", () => {
  it("treats an unconfirmed fee as missing", () => {
    expect(confirmedDeliveryFee(order())).toBeNull();
    expect(confirmedDeliveryFee(order({ delivery_fee: 2_500 }))).toBeNull();
  });

  it("reads the fee from confirmed_delivery_fee or a confirmed delivery_fee", () => {
    expect(confirmedDeliveryFee(order(withFee))).toBe(3_000);
    expect(
      confirmedDeliveryFee(
        order({ delivery_fee: 2_500, delivery_fee_confirmed: true }),
      ),
    ).toBe(2_500);
    // A confirmed fee of 0 (free delivery) is still confirmed.
    expect(confirmedDeliveryFee(order({ confirmed_delivery_fee: 0 }))).toBe(0);
  });

  it("adds the confirmed fee to the subtotal for the grand total", () => {
    expect(grandTotal(order(withFee))).toBe(53_000);
    expect(grandTotal(order())).toBe(50_000);
  });

  it("never reports a negative balance", () => {
    expect(balanceDue(order({ ...withFee, amount_paid: 20_000 }))).toBe(33_000);
    expect(balanceDue(order({ ...withFee, amount_paid: 60_000 }))).toBe(0);
    expect(balanceDue(order({ amount_paid: null }))).toBe(50_000);
  });
});

describe("blockersForNext guards", () => {
  it("blocks confirming until the delivery fee is confirmed", () => {
    const blockers = blockersForNext(order());
    expect(blockers.map((b) => b.kind)).toEqual(["delivery_fee"]);
    expect(blockers[0].actionLabel).toBe("Set delivery fee");
    expect(canAdvance(order())).toBe(false);
    expect(canAdvance(order(withFee))).toBe(true);
  });

  it("still blocks later steps when the fee was never confirmed", () => {
    expect(
      blockersForNext(order({ status: "processing" })).map((b) => b.kind),
    ).toEqual(["delivery_fee"]);
  });

  it("does not require payment before the delivery step", () => {
    expect(blockersForNext(order({ status: "processing", ...withFee }))).toEqual(
      [],
    );
  });

  it("blocks delivery until the order is marked paid", () => {
    const ready = order({ status: "ready", ...withFee, amount_paid: 53_000 });
    // Fully paid in cash terms but not marked paid: DB guard still applies.
    expect(blockersForNext(ready).map((b) => b.kind)).toEqual(["payment"]);
    expect(blockersForNext(ready)[0].actionLabel).toBe("Record payment");
    expect(canAdvance({ ...ready, payment_status: "paid" })).toBe(true);
    expect(canAdvance({ ...ready, payment_status: "partial" })).toBe(false);
  });

  it("lets cash-on-delivery orders be delivered before payment", () => {
    const cod = order({
      status: "ready",
      ...withFee,
      payment_method: "cash_on_delivery",
    });
    expect(isCashOnDelivery(cod)).toBe(true);
    expect(blockersForNext(cod)).toEqual([]);
    expect(canAdvance(cod)).toBe(true);
  });

  it("reports fee and payment together when both block delivery", () => {
    expect(
      blockersForNext(order({ status: "ready" })).map((b) => b.kind),
    ).toEqual(["delivery_fee", "payment"]);
  });

  it("has no blockers and cannot advance once delivered or cancelled", () => {
    for (const status of ["delivered", "cancelled"]) {
      expect(blockersForNext(order({ status }))).toEqual([]);
      expect(canAdvance(order({ status, ...withFee }))).toBe(false);
    }
  });
});

describe("customer contact links", () => {
  it("normalises local Nigerian numbers for WhatsApp and tel", () => {
    expect(whatsappLink("0803 123 4567")).toBe("https://wa.me/2348031234567");
    expect(telLink("08031234567")).toBe("tel:+2348031234567");
  });

  it("keeps already-international numbers", () => {
    expect(whatsappLink("+234 803 123 4567")).toBe(
      "https://wa.me/2348031234567",
    );
    expect(whatsappLink("002348031234567")).toBe(
      "https://wa.me/2348031234567",
    );
  });

  it("returns null for missing or unusable numbers", () => {
    expect(whatsappLink(null)).toBeNull();
    expect(whatsappLink("")).toBeNull();
    expect(telLink("123")).toBeNull();
  });
});
