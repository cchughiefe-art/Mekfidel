"use client";
import type { DatabaseRow } from "@/types/database";
type PaymentStatus = "unpaid" | "partial" | "paid" | "refunded";
type OrderRecord = Omit<DatabaseRow<"orders">, "status" | "created_at"> & {
  status: string;
  created_at: string;
  // Optional until the backend migration lands; UI degrades gracefully.
  payment_status?: PaymentStatus | null;
  amount_paid?: number | null;
  confirmed_delivery_fee?: number | null;
  reservation_expires_at?: string | null;
} & { items: DatabaseRow<"order_items">[] };

import { searchTerm } from "@/lib/utils/safe-content";
import {
  ORDER_STATUSES,
  advancedToast,
  balanceDue,
  blockersForNext,
  canAdvance,
  grandTotal,
  isPaid,
  isTerminalStatus,
  needsDeliveryFee,
  nextStatus,
  pipelineSteps,
  quickActionLabel,
  statusLabel,
  telLink,
  whatsappLink,
  type BlockerKind,
} from "@/lib/orders/workflow";

import { useEffect, useState } from "react";
import { useDebouncedValue } from "../_lib/use-debounced-value";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import {
  formatPrice,
  formatDateTime,
  getStatusColor,
} from "@/lib/utils/format";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import {
  Search,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Check,
  MessageCircle,
  Phone,
  TriangleAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import type { OrderStatus } from "@/types";

const ITEMS_PER_PAGE = 10;

async function patchOrder(id: string, body: Record<string, unknown>) {
  const response = await fetch(`/api/orders/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Failed to update the order");
  }
  return response.json().catch(() => null);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Fee-to-confirm / balance-due / paid badges, shared by table and cards. */
function OrderBadges({ order }: { order: OrderRecord }) {
  const due = balanceDue(order);
  return (
    <span className="flex flex-wrap gap-1">
      {!isTerminalStatus(order.status) && needsDeliveryFee(order) && (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
          Delivery fee to confirm
        </span>
      )}
      {isPaid(order) ? (
        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/40 dark:text-green-200">
          Paid
        </span>
      ) : due > 0 ? (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
          {formatPrice(due)} due
        </span>
      ) : null}
    </span>
  );
}

/**
 * One-click next step. When a guard blocks it (delivery fee / payment),
 * the button names the blocker and opens the detail view on the fix.
 */
function QuickActionButton({
  order,
  pending,
  onAdvance,
  onBlocked,
  className = "",
}: {
  order: OrderRecord;
  pending: boolean;
  onAdvance: (order: OrderRecord) => void;
  onBlocked: (order: OrderRecord, kind: BlockerKind) => void;
  className?: string;
}) {
  const label = quickActionLabel(order.status);
  if (!label) return null;
  const blockers = blockersForNext(order);
  if (blockers.length > 0) {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => onBlocked(order, blockers[0].kind)}
        title={blockers[0].message}
        className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-200 disabled:opacity-50 dark:bg-amber-900/40 dark:text-amber-100 ${className}`}
      >
        <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
        {blockers[0].actionLabel}
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => onAdvance(order)}
      className={`inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50 ${className}`}
    >
      {pending ? "Working…" : label}
      {!pending && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

/** Pending -> Confirmed -> Processing -> Ready -> Delivered stepper. */
function PipelineStepper({ status }: { status: string }) {
  const steps = pipelineSteps(status);
  return (
    <div>
      <ol className="flex items-start" aria-label={`Order status: ${statusLabel(status)}`}>
        {steps.map((step, index) => (
          <li key={step.status} className="flex flex-1 items-start last:flex-none">
            <div className="flex flex-col items-center">
              <span
                aria-current={step.state === "current" ? "step" : undefined}
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                  step.state === "done"
                    ? "bg-green-600 text-white"
                    : step.state === "current"
                      ? "bg-blue-600 text-white ring-4 ring-blue-100 dark:ring-blue-900/50"
                      : step.state === "cancelled"
                        ? "bg-red-100 text-red-400 dark:bg-red-900/40"
                        : "bg-gray-100 text-gray-400 dark:bg-gray-800"
                }`}
              >
                {step.state === "done" ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={`mt-1 text-center text-[11px] leading-tight ${
                  step.state === "current"
                    ? "font-semibold text-gray-900 dark:text-gray-100"
                    : "text-gray-500"
                }`}
              >
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`mx-1 mt-3.5 h-0.5 flex-1 rounded ${
                  step.state === "done"
                    ? "bg-green-600"
                    : step.state === "cancelled"
                      ? "bg-red-200 dark:bg-red-900/60"
                      : "bg-gray-200 dark:bg-gray-700"
                }`}
              />
            )}
          </li>
        ))}
      </ol>
      {status === "cancelled" && (
        <p className="mt-2 text-sm font-medium text-red-600">
          This order was cancelled and its reserved stock was released.
        </p>
      )}
      {status === "delivered" && (
        <p className="mt-2 text-sm font-medium text-green-700">
          Delivered — nothing left to do on this order.
        </p>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [paymentForm, setPaymentForm] = useState({
    payment_status: "unpaid" as PaymentStatus,
    amount_paid: "",
    confirmed_delivery_fee: "",
    notes: "",
  });
  // Inline blocker-resolution inputs in the detail modal.
  const [blockerFee, setBlockerFee] = useState("");
  const [blockerPayment, setBlockerPayment] = useState("");
  const [focusBlocker, setFocusBlocker] = useState<BlockerKind | null>(null);

  const openOrder = (order: OrderRecord, focus?: BlockerKind) => {
    setPaymentForm({
      payment_status: (order.payment_status as PaymentStatus) ?? "unpaid",
      amount_paid: order.amount_paid != null ? String(order.amount_paid) : "",
      confirmed_delivery_fee:
        order.confirmed_delivery_fee != null
          ? String(order.confirmed_delivery_fee)
          : "",
      notes: order.notes ?? "",
    });
    setBlockerFee(order.delivery_fee > 0 ? String(order.delivery_fee) : "");
    setBlockerPayment(String(balanceDue(order)));
    setFocusBlocker(focus ?? null);
    setSelectedOrder(order);
  };

  // Land the admin's cursor on the field that unblocks the order.
  useEffect(() => {
    if (!selectedOrder || !focusBlocker) return;
    const id =
      focusBlocker === "delivery_fee" ? "blocker-fee" : "blocker-payment";
    const timer = window.setTimeout(() => {
      const input = document.getElementById(id) as HTMLInputElement | null;
      input?.scrollIntoView({ block: "center", behavior: "smooth" });
      input?.focus({ preventScroll: true });
      input?.select();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [selectedOrder, focusBlocker]);

  // Check authentication
  const {
    data: session,
    isLoading: sessionLoading,
    error: sessionError,
  } = useQuery({
    queryKey: ["admin-session"],
    queryFn: async () => {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();
      if (error) throw error;
      if (!session) throw new Error("Not authenticated");
      return session;
    },
  });

  const {
    data: orderResult,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["admin-orders", debouncedSearch, statusFilter, currentPage],
    enabled: !!session,
    queryFn: async () => {
      let query = supabase
        .from("orders")
        .select("*, items:order_items(*)", { count: "exact" })
        .order("created_at", { ascending: false });

      if (statusFilter) {
        query = query.eq("status", statusFilter);
      }

      if (debouncedSearch) {
        query = query.or(
          `customer_name.ilike.%${searchTerm(debouncedSearch)}%,customer_phone.ilike.%${searchTerm(debouncedSearch)}%,customer_email.ilike.%${searchTerm(debouncedSearch)}%`,
        );
      }

      const { data, error, count } = await query
        .order("id")
        .range(
          (currentPage - 1) * ITEMS_PER_PAGE,
          currentPage * ITEMS_PER_PAGE - 1,
        );
      if (error) throw error;
      return { rows: data as OrderRecord[], count };
    },
  });
  const orders = orderResult?.rows;

  // Cheap head-counts per status for the filter chips (respecting search).
  // A failure here only hides the numbers; the chips still work.
  const { data: statusCounts } = useQuery({
    queryKey: ["admin-order-counts", debouncedSearch],
    enabled: !!session,
    queryFn: async (): Promise<Record<string, number> | null> => {
      try {
        const countFor = async (status: string) => {
          let query = supabase
            .from("orders")
            .select("id", { count: "exact", head: true });
          if (status) query = query.eq("status", status);
          if (debouncedSearch) {
            query = query.or(
              `customer_name.ilike.%${searchTerm(debouncedSearch)}%,customer_phone.ilike.%${searchTerm(debouncedSearch)}%,customer_email.ilike.%${searchTerm(debouncedSearch)}%`,
            );
          }
          const { count, error } = await query;
          if (error) throw error;
          return count ?? 0;
        };
        const keys = ["", ...ORDER_STATUSES];
        const values = await Promise.all(keys.map(countFor));
        return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
      } catch {
        return null;
      }
    },
  });

  // Calculate pagination
  const totalPages = Math.ceil((orderResult?.count || 0) / ITEMS_PER_PAGE);
  const paginatedOrders = orders || [];

  const syncSelected = (id: string, patch: Partial<OrderRecord>) =>
    setSelectedOrder((prev) =>
      prev && prev.id === id ? { ...prev, ...patch } : prev,
    );

  // One-click next step from the list or the modal's action bar.
  const advanceMutation = useMutation({
    mutationFn: async (order: OrderRecord) => {
      const next = nextStatus(order.status);
      if (!next) throw new Error("This order has no next step");
      await patchOrder(order.id, { status: next });
      return next;
    },
    onSuccess: (next, order) => {
      queryClient.invalidateQueries();
      toast.success(`${advancedToast(next)} — ${order.customer_name}`);
      syncSelected(order.id, { status: next });
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Failed to update status")),
  });

  // Resolve a blocker and advance in one action: save the fee/payment
  // first, then move the status. If another blocker remains (fee saved
  // but payment still needed to deliver), stop and say so plainly.
  const resolveMutation = useMutation({
    mutationFn: async ({
      order,
      kind,
      value,
    }: {
      order: OrderRecord;
      kind: BlockerKind;
      value: number;
    }) => {
      const next = nextStatus(order.status);
      if (!next) throw new Error("This order has no next step");
      const patch: Partial<OrderRecord> =
        kind === "delivery_fee"
          ? { confirmed_delivery_fee: value, delivery_fee: value, delivery_fee_confirmed: true }
          : {
              payment_status: "paid",
              amount_paid: (order.amount_paid ?? 0) + value,
            };
      await patchOrder(
        order.id,
        kind === "delivery_fee"
          ? { confirmed_delivery_fee: value }
          : { payment_status: "paid", amount_paid: patch.amount_paid },
      );
      const updated = { ...order, ...patch };
      const remaining = blockersForNext(updated);
      if (remaining.length > 0) {
        return { patch, advancedTo: null as OrderStatus | null, remaining };
      }
      try {
        await patchOrder(order.id, { status: next });
      } catch (error) {
        throw new Error(
          `${kind === "delivery_fee" ? "Delivery fee" : "Payment"} saved, but the order could not move on: ${errorMessage(error, "unknown error")}`,
        );
      }
      return { patch, advancedTo: next as OrderStatus | null, remaining };
    },
    onSuccess: ({ patch, advancedTo, remaining }, { order, kind }) => {
      queryClient.invalidateQueries();
      syncSelected(order.id, {
        ...patch,
        ...(advancedTo ? { status: advancedTo } : {}),
      });
      setPaymentForm((prev) => ({
        ...prev,
        ...(patch.confirmed_delivery_fee != null
          ? { confirmed_delivery_fee: String(patch.confirmed_delivery_fee) }
          : {}),
        ...(patch.amount_paid != null
          ? {
              amount_paid: String(patch.amount_paid),
              payment_status: "paid" as PaymentStatus,
            }
          : {}),
      }));
      if (advancedTo) {
        toast.success(`${advancedToast(advancedTo)} — ${order.customer_name}`);
        setFocusBlocker(null);
      } else {
        toast.success(
          kind === "delivery_fee"
            ? "Delivery fee saved. One more thing before this can be delivered:"
            : "Payment recorded.",
        );
        setBlockerPayment(String(balanceDue({ ...order, ...patch })));
        setFocusBlocker(remaining[0]?.kind ?? null);
      }
    },
    onError: (error) => {
      // The first save may have landed even if advancing failed.
      queryClient.invalidateQueries();
      toast.error(errorMessage(error, "Could not complete that step"));
    },
  });

  const paymentMutation = useMutation({
    mutationFn: async (order: OrderRecord) => {
      const amountPaid = paymentForm.amount_paid.trim()
        ? Number(paymentForm.amount_paid)
        : 0;
      const fee = paymentForm.confirmed_delivery_fee.trim()
        ? Number(paymentForm.confirmed_delivery_fee)
        : null;
      if (Number.isNaN(amountPaid) || amountPaid < 0)
        throw new Error("Amount paid must be 0 or more");
      if (fee != null && (Number.isNaN(fee) || fee < 0))
        throw new Error("Confirmed delivery fee must be 0 or more, or left empty");
      const body: Record<string, unknown> = {
        payment_status: paymentForm.payment_status,
        amount_paid: amountPaid,
        notes: paymentForm.notes,
      };
      // The API schema rejects a null fee; omit it, or explicitly
      // unconfirm a previously confirmed fee while still pending.
      if (fee != null) body.confirmed_delivery_fee = fee;
      else if (!needsDeliveryFee(order) && order.status === "pending")
        body.delivery_fee_confirmed = false;
      await patchOrder(order.id, body);
      return { amountPaid, fee, unconfirmed: body.delivery_fee_confirmed === false };
    },
    onSuccess: ({ amountPaid, fee, unconfirmed }, order) => {
      queryClient.invalidateQueries();
      toast.success("Payment details saved");
      syncSelected(order.id, {
        payment_status: paymentForm.payment_status,
        amount_paid: amountPaid,
        ...(fee != null
          ? { confirmed_delivery_fee: fee, delivery_fee: fee, delivery_fee_confirmed: true }
          : unconfirmed
            ? { confirmed_delivery_fee: null, delivery_fee_confirmed: false }
            : {}),
        notes: paymentForm.notes,
      });
      setBlockerPayment(
        String(
          balanceDue({
            ...order,
            amount_paid: amountPaid,
            ...(fee != null ? { confirmed_delivery_fee: fee } : {}),
          }),
        ),
      );
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Failed to save payment details")),
  });

  // Cancelling releases reserved stock; it is the only step that asks first.
  const cancelMutation = useMutation({
    mutationFn: async (order: OrderRecord) => {
      await patchOrder(order.id, { status: "cancelled" });
    },
    onSuccess: (_data, order) => {
      queryClient.invalidateQueries();
      toast.success(`Order cancelled; stock released — ${order.customer_name}`);
      setSelectedOrder((prev) => (prev?.id === order.id ? null : prev));
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Failed to cancel the order")),
  });

  const handleCancel = (order: OrderRecord) => {
    if (
      window.confirm(
        `Cancel ${order.customer_name}'s order and release its reserved stock?`,
      )
    ) {
      cancelMutation.mutate(order);
    }
  };

  const pendingOrderId =
    (advanceMutation.isPending && advanceMutation.variables?.id) ||
    (resolveMutation.isPending && resolveMutation.variables?.order.id) ||
    (cancelMutation.isPending && cancelMutation.variables?.id) ||
    null;

  const submitBlocker = (order: OrderRecord, kind: BlockerKind) => {
    const raw = kind === "delivery_fee" ? blockerFee : blockerPayment;
    const value = raw.trim() ? Number(raw) : NaN;
    if (Number.isNaN(value) || value < 0) {
      toast.error(
        kind === "delivery_fee"
          ? "Enter the agreed delivery fee (0 if delivery is free)"
          : "Enter the amount the customer paid",
      );
      return;
    }
    resolveMutation.mutate({ order, kind, value });
  };

  // Show authentication error
  if (!sessionLoading && sessionError) {
    return (
      <div className="text-center py-12 px-4">
        <p className="text-red-600 mb-4">
          You must be logged in to access this page.
        </p>
        <a href="/auth/login" className="text-blue-600 hover:text-blue-700">
          Go to Login
        </a>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12 px-4">
        <p className="text-red-600">
          Error loading orders:{" "}
          {error instanceof Error ? error.message : "Could not load data"}
        </p>
      </div>
    );
  }

  const selectedBlockers = selectedOrder ? blockersForNext(selectedOrder) : [];
  const selectedNextLabel = selectedOrder
    ? quickActionLabel(selectedOrder.status)
    : null;
  const whatsapp = selectedOrder ? whatsappLink(selectedOrder.customer_phone) : null;
  const tel = selectedOrder ? telLink(selectedOrder.customer_phone) : null;

  return (
    <div className="space-y-6 px-4 sm:px-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Orders</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">
          Manage customer orders — use the blue button on each order to move
          it to its next step.
        </p>
      </div>

      {/* Search and status chips */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <label htmlFor="orders-search" className="sr-only">Search orders</label>
          <input
            id="orders-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by name, phone or email…"
            className="input-field pl-12 w-full"
          />
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter orders by status"
        >
          {["", ...ORDER_STATUSES].map((status) => {
            const active = statusFilter === status;
            const count = statusCounts?.[status];
            return (
              <button
                key={status || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatusFilter(status);
                  setCurrentPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                {status ? statusLabel(status) : "All"}
                {count != null && (
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                      active
                        ? "bg-white/25 text-white"
                        : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto" tabIndex={0} aria-label="Scrollable table">
        <div className="overflow-x-auto" tabIndex={0} aria-label="Orders table">
          <table className="w-full min-w-[860px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Customer
                </th>
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Items
                </th>
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Total
                </th>
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Status
                </th>
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Payment
                </th>
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Date
                </th>
                <th scope="col" className="text-right px-6 py-4 text-sm font-semibold text-gray-700">
                  Next step
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-20">
                    <div className="flex justify-center">
                      <Spinner />
                    </div>
                  </td>
                </tr>
              ) : paginatedOrders?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center text-gray-500">
                    No orders found
                    {statusFilter &&
                      ` with status “${statusLabel(statusFilter)}”`}
                    {debouncedSearch && ` matching “${debouncedSearch}”`}.
                  </td>
                </tr>
              ) : (
                paginatedOrders?.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <span className="block font-medium text-gray-900">
                        {order.customer_name}
                      </span>
                      <span className="block text-sm text-gray-500">
                        {order.customer_phone}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-700">
                      {order.items?.length || 0}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {formatPrice(grandTotal(order))}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(
                          order.status,
                        )}`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700">
                      <span className="mb-1 block capitalize">
                        {(order.payment_status ?? "unpaid").replace(/_/g, " ")}
                      </span>
                      <OrderBadges order={order} />
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {formatDateTime(order.created_at)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <QuickActionButton
                          order={order}
                          pending={pendingOrderId === order.id}
                          onAdvance={(o) => advanceMutation.mutate(o)}
                          onBlocked={openOrder}
                        />
                        <button
                          onClick={() => openOrder(order)}
                          className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                          title="View details"
                          aria-label={`View ${order.customer_name}'s order`}
                        >
                          <Eye className="w-4 h-4 text-blue-600" />
                        </button>
                        {!isTerminalStatus(order.status) && (
                          <button
                            onClick={() => handleCancel(order)}
                            disabled={pendingOrderId === order.id}
                            className="p-2 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Cancel order (releases stock)"
                            aria-label={`Cancel ${order.customer_name}'s order`}
                          >
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {isLoading ? (
          <div className="py-20 flex justify-center">
            <Spinner />
          </div>
        ) : paginatedOrders?.length === 0 ? (
          <div className="text-center py-12 text-gray-500">No orders found</div>
        ) : (
          paginatedOrders?.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 space-y-3"
            >
              <div className="flex justify-between items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 truncate">
                    {order.customer_name}
                  </p>
                  <p className="text-sm text-gray-500">
                    {order.customer_phone}
                  </p>
                </div>
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${getStatusColor(
                    order.status,
                  )}`}
                >
                  {order.status}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <p className="text-gray-500">Items</p>
                  <p className="font-medium text-gray-900">
                    {order.items?.length || 0}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Total</p>
                  <p className="font-medium text-gray-900">
                    {formatPrice(grandTotal(order))}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Date</p>
                  <p className="font-medium text-gray-900 text-xs">
                    {formatDateTime(order.created_at).split(" ")[0]}
                  </p>
                </div>
              </div>

              <OrderBadges order={order} />

              <div className="flex gap-2 pt-2 border-t border-gray-100">
                <QuickActionButton
                  order={order}
                  pending={pendingOrderId === order.id}
                  onAdvance={(o) => advanceMutation.mutate(o)}
                  onBlocked={openOrder}
                  className="flex-1 !py-3 !text-sm"
                />
                <button
                  onClick={() => openOrder(order)}
                  className={`px-3 py-3 text-sm font-medium rounded-lg transition-colors ${
                    quickActionLabel(order.status)
                      ? "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                      : "flex-1 bg-blue-600 text-white hover:bg-blue-700"
                  }`}
                >
                  Details
                </button>
                {!isTerminalStatus(order.status) && (
                  <button
                    onClick={() => handleCancel(order)}
                    disabled={pendingOrderId === order.id}
                    className="px-3 py-3 bg-red-50 text-red-600 text-sm font-medium rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 dark:bg-red-900/30"
                    aria-label={`Cancel ${order.customer_name}'s order`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between bg-white rounded-lg border border-gray-100 p-3 sm:p-4">
          <button
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">
              Page <span className="font-semibold">{currentPage}</span> of{" "}
              <span className="font-semibold">{totalPages}</span>
            </span>
          </div>

          <button
            onClick={() =>
              setCurrentPage(Math.min(totalPages, currentPage + 1))
            }
            disabled={currentPage === totalPages}
            className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label="Next page"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Detail modal */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title="Order Details"
        size="lg"
      >
        {selectedOrder && (
          <div className="space-y-6">
            <PipelineStepper status={selectedOrder.status} />

            {/* Inline blocker resolution: fix it here, advance in one go */}
            {selectedBlockers.length > 0 && selectedNextLabel && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/40">
                <p className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-100">
                  <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  One thing first: {selectedBlockers[0].actionLabel.toLowerCase()}
                </p>
                <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
                  {selectedBlockers[0].message}
                  {selectedBlockers.length > 1 &&
                    " After that, the payment will also need recording before delivery."}
                </p>
                {selectedBlockers[0].kind === "delivery_fee" ? (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <div className="flex-1">
                      <label htmlFor="blocker-fee" className="sr-only">
                        Agreed delivery fee in naira
                      </label>
                      <input
                        id="blocker-fee"
                        type="number"
                        min={0}
                        inputMode="decimal"
                        value={blockerFee}
                        onChange={(e) => setBlockerFee(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            submitBlocker(selectedOrder, "delivery_fee");
                        }}
                        placeholder="Agreed delivery fee (₦) — 0 if free"
                        className="input-field w-full"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={resolveMutation.isPending}
                      onClick={() => submitBlocker(selectedOrder, "delivery_fee")}
                      className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                    >
                      {resolveMutation.isPending
                        ? "Working…"
                        : `Confirm fee & ${selectedNextLabel.toLowerCase()}`}
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <div className="flex-1">
                      <label htmlFor="blocker-payment" className="sr-only">
                        Amount received in naira
                      </label>
                      <input
                        id="blocker-payment"
                        type="number"
                        min={0}
                        inputMode="decimal"
                        value={blockerPayment}
                        onChange={(e) => setBlockerPayment(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            submitBlocker(selectedOrder, "payment");
                        }}
                        placeholder="Amount received (₦)"
                        className="input-field w-full"
                      />
                      <p className="mt-1 text-xs text-amber-800 dark:text-amber-200">
                        Balance due is {formatPrice(balanceDue(selectedOrder))}.
                        This adds to the {formatPrice(selectedOrder.amount_paid ?? 0)}{" "}
                        already recorded and marks the order paid.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={resolveMutation.isPending}
                      onClick={() => submitBlocker(selectedOrder, "payment")}
                      className="self-start rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                    >
                      {resolveMutation.isPending
                        ? "Working…"
                        : "Record payment & deliver"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Customer Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  Customer
                </p>
                <p className="font-medium text-gray-900">
                  {selectedOrder.customer_name}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  Phone
                </p>
                <p className="font-medium text-gray-900">
                  {selectedOrder.customer_phone}
                </p>
                {(whatsapp || tel) && (
                  <span className="mt-2 flex gap-2">
                    {whatsapp && (
                      <a
                        href={whatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-green-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        WhatsApp
                      </a>
                    )}
                    {tel && (
                      <a
                        href={tel}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        Call
                      </a>
                    )}
                  </span>
                )}
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  Email
                </p>
                <p className="font-medium text-gray-900 break-all text-sm">
                  {selectedOrder.customer_email}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  Date
                </p>
                <p className="font-medium text-gray-900 text-sm">
                  {formatDateTime(selectedOrder.created_at)}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  Address
                </p>
                <p className="font-medium text-gray-900">
                  {selectedOrder.customer_address}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  State
                </p>
                <p className="font-medium text-gray-900">
                  {selectedOrder.state}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  City
                </p>
                <p className="font-medium text-gray-900">
                  {selectedOrder.city}
                </p>
              </div>
            </div>

            {/* Items */}
            <div className="border-t pt-4">
              <p className="font-semibold mb-3 text-gray-900">Items</p>
              <div className="space-y-2">
                {selectedOrder.items?.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between text-sm bg-gray-50 p-3 rounded-lg"
                  >
                    <span className="text-gray-700">
                      {item.product_name} × {item.quantity}
                    </span>
                    <span className="font-medium text-gray-900">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-1 border-t pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Subtotal</span>
                  <span>
                    {formatPrice(selectedOrder.subtotal ?? selectedOrder.total)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    Delivery
                    {selectedOrder.delivery_zone
                      ? ` (${selectedOrder.delivery_zone})`
                      : ""}
                  </span>
                  <span>
                    {needsDeliveryFee(selectedOrder)
                      ? "To confirm with customer"
                      : formatPrice(
                          selectedOrder.confirmed_delivery_fee ??
                            selectedOrder.delivery_fee ??
                            0,
                        )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Payment method</span>
                  <span className="capitalize">
                    {(selectedOrder.payment_method || "pay_on_confirmation").replace(
                      /_/g,
                      " ",
                    )}
                  </span>
                </div>
              </div>
              <div className="flex justify-between mt-4 pt-4 border-t font-bold text-base sm:text-lg">
                <span className="text-gray-900">Grand total</span>
                <span className="text-blue-600">
                  {formatPrice(grandTotal(selectedOrder))}
                </span>
              </div>
              <div className="mt-2 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Amount paid</span>
                  <span>{formatPrice(selectedOrder.amount_paid ?? 0)}</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-gray-700">Balance due</span>
                  <span className={balanceDue(selectedOrder) > 0 ? "text-amber-700" : "text-green-700"}>
                    {formatPrice(balanceDue(selectedOrder))}
                  </span>
                </div>
              </div>
              <p className="mt-3 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
                {selectedOrder.inventory_reserved
                  ? `Stock for this order is reserved (held for this customer, so it is not available to other buyers)${
                      selectedOrder.reservation_expires_at
                        ? ` until ${formatDateTime(selectedOrder.reservation_expires_at)}`
                        : ""
                    }. Cancelling the order releases it back to available stock.`
                  : "No stock is currently reserved for this order."}
              </p>
            </div>

            {/* Notes */}
            {selectedOrder.notes && (
              <div className="border-t pt-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  Notes
                </p>
                <p className="text-gray-700 text-sm">{selectedOrder.notes}</p>
              </div>
            )}

            {/* Payment editor */}
            <div className="border-t pt-4">
              <p className="font-semibold mb-4 text-gray-900">Payment</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="order-payment-status" className="mb-1 block text-xs font-medium text-gray-600">
                    Payment status
                  </label>
                  <select
                    id="order-payment-status"
                    value={paymentForm.payment_status}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, payment_status: e.target.value as PaymentStatus })
                    }
                    className="input-field w-full"
                  >
                    <option value="unpaid">Unpaid</option>
                    <option value="partial">Partially paid</option>
                    <option value="paid">Paid</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="order-amount-paid" className="mb-1 block text-xs font-medium text-gray-600">
                    Amount paid (₦)
                  </label>
                  <input
                    id="order-amount-paid"
                    type="number"
                    min={0}
                    inputMode="decimal"
                    value={paymentForm.amount_paid}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount_paid: e.target.value })}
                    className="input-field w-full"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label htmlFor="order-confirmed-fee" className="mb-1 block text-xs font-medium text-gray-600">
                    Confirmed delivery fee (₦)
                  </label>
                  <input
                    id="order-confirmed-fee"
                    type="number"
                    min={0}
                    inputMode="decimal"
                    value={paymentForm.confirmed_delivery_fee}
                    onChange={(e) => setPaymentForm({ ...paymentForm, confirmed_delivery_fee: e.target.value })}
                    className="input-field w-full"
                    placeholder="Empty = still to confirm"
                  />
                </div>
              </div>
              <div className="mt-3">
                <label htmlFor="order-notes" className="mb-1 block text-xs font-medium text-gray-600">
                  Order notes
                </label>
                <textarea
                  id="order-notes"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="input-field w-full"
                  rows={2}
                />
              </div>
              <button
                type="button"
                onClick={() => paymentMutation.mutate(selectedOrder)}
                disabled={paymentMutation.isPending}
                className="mt-3 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {paymentMutation.isPending ? "Saving…" : "Save payment details"}
              </button>
            </div>

            {/* Sticky action bar: next step first, cancel asks, close */}
            <div className="sticky -bottom-5 sm:-bottom-6 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 border-t border-gray-100 bg-white/95 px-5 py-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95 sm:px-6">
              <div className="flex gap-2">
                {selectedNextLabel &&
                  (canAdvance(selectedOrder) ? (
                    <button
                      type="button"
                      onClick={() => advanceMutation.mutate(selectedOrder)}
                      disabled={pendingOrderId === selectedOrder.id}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                    >
                      {pendingOrderId === selectedOrder.id
                        ? "Working…"
                        : selectedNextLabel}
                      {pendingOrderId !== selectedOrder.id && (
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setFocusBlocker(selectedBlockers[0]?.kind ?? null)
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-100"
                    >
                      <TriangleAlert className="h-4 w-4" aria-hidden="true" />
                      {selectedBlockers[0]?.actionLabel} to continue
                    </button>
                  ))}
                {!isTerminalStatus(selectedOrder.status) && (
                  <button
                    type="button"
                    onClick={() => handleCancel(selectedOrder)}
                    disabled={pendingOrderId === selectedOrder.id}
                    className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50 dark:bg-red-900/30"
                  >
                    {cancelMutation.isPending ? "Cancelling…" : "Cancel order"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-lg bg-gray-100 px-4 py-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
