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

function orderGrandTotal(order: OrderRecord): number {
  const fee = order.confirmed_delivery_fee ?? (order.delivery_fee_confirmed ? order.delivery_fee : null);
  if (fee != null) return (order.subtotal ?? order.total) + fee;
  return order.grand_total ?? order.total;
}
function orderBalanceDue(order: OrderRecord): number {
  return Math.max(0, orderGrandTotal(order) - (order.amount_paid ?? 0));
}
import { searchTerm } from "@/lib/utils/safe-content";

import { useState } from "react";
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
import { Search, Eye, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import toast from "react-hot-toast";
import type { OrderStatus } from "@/types";

const statuses: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "ready",
  "delivered",
  "cancelled",
];

const ITEMS_PER_PAGE = 10;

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
  const openOrder = (order: OrderRecord) => {
    setPaymentForm({
      payment_status: order.payment_status ?? "unpaid",
      amount_paid: order.amount_paid != null ? String(order.amount_paid) : "",
      confirmed_delivery_fee:
        order.confirmed_delivery_fee != null
          ? String(order.confirmed_delivery_fee)
          : "",
      notes: order.notes ?? "",
    });
    setSelectedOrder(order);
  };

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
      return { rows: data, count };
    },
  });
  const orders = orderResult?.rows;

  // Calculate pagination
  const totalPages = Math.ceil((orderResult?.count || 0) / ITEMS_PER_PAGE);
  const paginatedOrders = orders || [];

  // Use server API route for updating status
  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) => {
      const response = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update status");
      }

      return response.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries();
      toast.success("Status updated successfully");
      setSelectedOrder((prev) =>
        prev ? { ...prev, status: variables.status } : prev,
      );
    },
    onError: (error) => {
      console.error("Status update error:", error);
      toast.error(
        (error instanceof Error ? error.message : undefined) ||
          "Failed to update status",
      );
    },
  });

  const paymentMutation = useMutation({
    mutationFn: async (id: string) => {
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
      const response = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_status: paymentForm.payment_status,
          amount_paid: amountPaid,
          confirmed_delivery_fee: fee,
          notes: paymentForm.notes,
        }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Failed to save payment details");
      }
      return { amountPaid, fee };
    },
    onSuccess: ({ amountPaid, fee }) => {
      queryClient.invalidateQueries();
      toast.success("Payment details saved");
      setSelectedOrder((prev) =>
        prev
          ? {
              ...prev,
              payment_status: paymentForm.payment_status,
              amount_paid: amountPaid,
              confirmed_delivery_fee: fee,
              notes: paymentForm.notes,
            }
          : prev,
      );
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Failed to save payment details",
      ),
  });

  // Use server API route for deleting
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete order");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      toast.success("Order cancelled; stock released");
      setSelectedOrder(null);
      setCurrentPage(1);
    },
    onError: (error) => {
      console.error("Delete error:", error);
      toast.error(
        (error instanceof Error ? error.message : undefined) ||
          "Failed to delete order",
      );
    },
  });

  const handleDelete = (id: string) => {
    if (window.confirm("Cancel this order and release its reserved stock?")) {
      deleteMutation.mutate(id);
    }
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

  return (
    <div className="space-y-6 px-4 sm:px-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Orders</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">
          Manage customer orders
        </p>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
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
            placeholder="Search orders..."
            className="input-field pl-12 w-full"
          />
        </div>
        <label htmlFor="orders-status-filter" className="sr-only">Filter by status</label>
        <select
          id="orders-status-filter"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="input-field w-full sm:w-auto"
        >
          <option value="">All Status</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto" tabIndex={0} aria-label="Scrollable table">
        <div className="overflow-x-auto" tabIndex={0} aria-label="Orders table">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Customer
                </th>
                <th scope="col" className="text-left px-6 py-4 text-sm font-semibold text-gray-700">
                  Phone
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
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-20">
                    <div className="flex justify-center">
                      <Spinner />
                    </div>
                  </td>
                </tr>
              ) : paginatedOrders?.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center text-gray-500">
                    No orders found
                  </td>
                </tr>
              ) : (
                paginatedOrders?.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {order.customer_name}
                    </td>
                    <td className="px-6 py-4 text-gray-500 text-sm">
                      {order.customer_phone}
                    </td>
                    <td className="px-6 py-4 text-gray-700">
                      {order.items?.length || 0}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {formatPrice(orderGrandTotal(order))}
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
                      <span className="capitalize">{order.payment_status ?? "unpaid"}</span>
                      {orderBalanceDue(order) > 0 && (
                        <span className="block text-xs text-amber-700">
                          {formatPrice(orderBalanceDue(order))} due
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {formatDateTime(order.created_at)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openOrder(order)}
                          className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                          title="View Details"
                          aria-label="Preview"
                        >
                          <Eye className="w-4 h-4 text-blue-600" />
                        </button>
                        <button
                          onClick={() => handleDelete(order.id)}
                          className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                          title="Cancel Order"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </button>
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
                    {formatPrice(order.total)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Date</p>
                  <p className="font-medium text-gray-900 text-xs">
                    {formatDateTime(order.created_at).split(" ")[0]}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-gray-100">
                <button
                  onClick={() => openOrder(order)}
                  className="flex-1 px-3 py-3 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors active:bg-blue-800"
                >
                  View Details
                </button>
                <button
                  onClick={() => handleDelete(order.id)}
                  className="px-3 py-3 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors active:bg-red-800"
                  aria-label="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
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
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title="Order Details"
        size="lg"
      >
        {selectedOrder && (
          <div className="space-y-6">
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
                    {selectedOrder.delivery_fee_confirmed
                      ? formatPrice(selectedOrder.delivery_fee || 0)
                      : "To confirm"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Payment</span>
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
                  {formatPrice(orderGrandTotal(selectedOrder))}
                </span>
              </div>
              <div className="mt-2 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Amount paid</span>
                  <span>{formatPrice(selectedOrder.amount_paid ?? 0)}</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-gray-700">Balance due</span>
                  <span className={orderBalanceDue(selectedOrder) > 0 ? "text-amber-700" : "text-green-700"}>
                    {formatPrice(orderBalanceDue(selectedOrder))}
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
                    placeholder="Empty = to confirm"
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
                onClick={() => paymentMutation.mutate(selectedOrder.id)}
                disabled={paymentMutation.isPending}
                className="mt-3 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {paymentMutation.isPending ? "Saving…" : "Save payment details"}
              </button>
            </div>

            {/* Status Update */}
            <div className="border-t pt-4">
              <p className="font-semibold mb-4 text-gray-900">Update Status</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {statuses
                  .filter(
                    (status) =>
                      status === selectedOrder.status ||
                      status === "cancelled" ||
                      (
                        {
                          pending: "confirmed",
                          confirmed: "processing",
                          processing: "ready",
                          ready: "delivered",
                        } as Record<string, string>
                      )[selectedOrder.status] === status,
                  )
                  .filter(
                    (status) =>
                      !["delivered", "cancelled"].includes(
                        selectedOrder.status,
                      ) || status === selectedOrder.status,
                  )
                  .map((status) => (
                    <button
                      key={status}
                      onClick={() =>
                        statusMutation.mutate({ id: selectedOrder.id, status })
                      }
                      disabled={statusMutation.isPending}
                      className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                        selectedOrder.status === status
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-50"
                      }`}
                    >
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </button>
                  ))}
              </div>
            </div>

            {/* Delete Button */}
            <div className="border-t pt-4 flex gap-2">
              <button
                onClick={() => setSelectedOrder(null)}
                className="flex-1 px-4 py-3 rounded-lg text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => handleDelete(selectedOrder.id)}
                disabled={deleteMutation.isPending}
                className="flex-1 px-4 py-3 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Cancelling..." : "Cancel Order"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
