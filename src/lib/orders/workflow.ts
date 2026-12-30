import type { OrderStatus } from "@/types";

/**
 * Pure order-workflow logic for the admin orders screen.
 *
 * Mirrors the database guards enforced by PATCH /api/orders/[id]:
 * - Sequence: pending -> confirmed -> processing -> ready -> delivered.
 *   Cancelled is terminal and releases reserved stock.
 * - Confirmed-or-later requires a confirmed delivery fee.
 * - Delivered requires payment_status = "paid", except cash_on_delivery
 *   (cash is collected at the door and recorded after delivery).
 *
 * Keeping this pure lets the list, the detail modal and the tests all
 * agree on what the next step is and what is blocking it.
 */

export const ORDER_PIPELINE: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "ready",
  "delivered",
];

export const ORDER_STATUSES: readonly OrderStatus[] = [
  ...ORDER_PIPELINE,
  "cancelled",
];

/** The subset of an order row the workflow decisions depend on. */
export interface WorkflowOrder {
  status: string;
  payment_status?: string | null;
  payment_method?: string | null;
  amount_paid?: number | null;
  confirmed_delivery_fee?: number | null;
  delivery_fee?: number | null;
  delivery_fee_confirmed?: boolean | null;
  subtotal?: number | null;
  grand_total?: number | null;
  total: number;
}

export function statusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function isTerminalStatus(status: string): boolean {
  return status === "delivered" || status === "cancelled";
}

/** Next status in the pipeline, or null when there is no next step. */
export function nextStatus(status: string): OrderStatus | null {
  const index = ORDER_PIPELINE.indexOf(status as OrderStatus);
  if (index < 0 || index === ORDER_PIPELINE.length - 1) return null;
  return ORDER_PIPELINE[index + 1];
}

const QUICK_ACTION_LABELS: Record<string, string> = {
  pending: "Confirm order",
  confirmed: "Start processing",
  processing: "Mark ready",
  ready: "Mark delivered",
};

/** One-click label for advancing from the current status, if any. */
export function quickActionLabel(status: string): string | null {
  return QUICK_ACTION_LABELS[status] ?? null;
}

const ADVANCED_TOASTS: Record<string, string> = {
  confirmed: "Order confirmed",
  processing: "Order is now processing",
  ready: "Order marked ready",
  delivered: "Order marked delivered",
};

export function advancedToast(next: OrderStatus): string {
  return ADVANCED_TOASTS[next] ?? `Order moved to ${statusLabel(next)}`;
}

export type PipelineStepState = "done" | "current" | "upcoming" | "cancelled";

export interface PipelineStep {
  status: OrderStatus;
  label: string;
  state: PipelineStepState;
}

/** Stepper model: where the order sits in pending -> ... -> delivered. */
export function pipelineSteps(status: string): PipelineStep[] {
  if (status === "cancelled") {
    return ORDER_PIPELINE.map((step) => ({
      status: step,
      label: statusLabel(step),
      state: "cancelled" as const,
    }));
  }
  const currentIndex = ORDER_PIPELINE.indexOf(status as OrderStatus);
  return ORDER_PIPELINE.map((step, index) => ({
    status: step,
    label: statusLabel(step),
    state:
      status === "delivered" || index < currentIndex
        ? ("done" as const)
        : index === currentIndex
          ? ("current" as const)
          : ("upcoming" as const),
  }));
}

/** Confirmed delivery fee in naira, or null while it is still to confirm. */
export function confirmedDeliveryFee(order: WorkflowOrder): number | null {
  if (order.confirmed_delivery_fee != null) return order.confirmed_delivery_fee;
  if (order.delivery_fee_confirmed) return order.delivery_fee ?? 0;
  return null;
}

export function needsDeliveryFee(order: WorkflowOrder): boolean {
  return confirmedDeliveryFee(order) == null;
}

export function grandTotal(order: WorkflowOrder): number {
  const fee = confirmedDeliveryFee(order);
  if (fee != null) return (order.subtotal ?? order.total) + fee;
  return order.grand_total ?? order.total;
}

export function balanceDue(order: WorkflowOrder): number {
  return Math.max(0, grandTotal(order) - (order.amount_paid ?? 0));
}

export function isCashOnDelivery(order: WorkflowOrder): boolean {
  return order.payment_method === "cash_on_delivery";
}

export function isPaid(order: WorkflowOrder): boolean {
  return order.payment_status === "paid";
}

export type BlockerKind = "delivery_fee" | "payment";

export interface WorkflowBlocker {
  kind: BlockerKind;
  /** Plain-English explanation shown to the admin. */
  message: string;
  /** Short label for the button that resolves it, e.g. "Set delivery fee". */
  actionLabel: string;
}

/**
 * What stops the order taking its next step right now. Empty when the
 * next step can be taken in one click (or there is no next step).
 */
export function blockersForNext(order: WorkflowOrder): WorkflowBlocker[] {
  const next = nextStatus(order.status);
  if (!next) return [];
  const blockers: WorkflowBlocker[] = [];
  if (needsDeliveryFee(order)) {
    blockers.push({
      kind: "delivery_fee",
      message:
        "The delivery fee has not been confirmed yet. Agree the fee with the customer, enter it here, and the order can move on.",
      actionLabel: "Set delivery fee",
    });
  }
  if (next === "delivered" && !isPaid(order) && !isCashOnDelivery(order)) {
    blockers.push({
      kind: "payment",
      message:
        "This order is not marked as paid yet. Record the payment first, then it can be marked delivered.",
      actionLabel: "Record payment",
    });
  }
  return blockers;
}

export function canAdvance(order: WorkflowOrder): boolean {
  return nextStatus(order.status) != null && blockersForNext(order).length === 0;
}

/**
 * Normalise a Nigerian customer phone number to international digits
 * (0803... -> 234803...), for wa.me / tel: links. Null when unusable.
 */
export function phoneDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `234${digits.slice(1)}`;
  return digits.length >= 7 ? digits : null;
}

export function whatsappLink(phone: string | null | undefined): string | null {
  const digits = phoneDigits(phone);
  return digits ? `https://wa.me/${digits}` : null;
}

export function telLink(phone: string | null | undefined): string | null {
  const digits = phoneDigits(phone);
  return digits ? `tel:+${digits}` : null;
}
