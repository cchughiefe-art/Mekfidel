"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useState, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useCart } from "@/providers/cart-provider";
import { formatPrice } from "@/lib/utils/format";
import { orderSchema } from "@/lib/utils/validators";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowLeft,
  Send,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import type { z } from "zod";
import { useSettings } from "@/hooks/use-supabase-query";
import {
  checkoutTotals,
  parseDeliveryZones,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  quoteDelivery,
} from "@/lib/commerce/delivery";
import { orderConfirmationLink } from "@/lib/site/contact";

type OrderFormData = z.output<typeof orderSchema>;
type OrderFormInput = z.input<typeof orderSchema>;

const nigeriaStates = [
  "Lagos",
  "Abuja",
  "Anambra",
  "Enugu",
  "Rivers",
  "Oyo",
  "Kano",
  "Kaduna",
  "Edo",
  "Delta",
  "Ogun",
  "Ondo",
  "Osun",
  "Ekiti",
  "Kwara",
  "Niger",
  "Plateau",
  "Benue",
  "Cross River",
  "Akwa Ibom",
  "Bayelsa",
  "Abia",
  "Ebonyi",
  "Imo",
  "Adamawa",
  "Bauchi",
  "Borno",
  "Gombe",
  "Taraba",
  "Yobe",
  "Jigawa",
  "Katsina",
  "Kebbi",
  "Sokoto",
  "Zamfara",
  "Nasarawa",
  "Kogi",
].sort();

export default function CartPage() {
  const {
    items,
    totalPrice,
    totalItems,
    updateQuantity,
    removeItem,
    clearCart,
    refreshCart,
  } = useCart();
  const orderKey = useRef<{ key: string; body: string } | null>(null);
  const [receipt, setReceipt] = useState<{
    id: string;
    total: number;
    subtotal?: number | null;
    delivery_fee?: number | null;
    delivery_fee_confirmed?: boolean | null;
    grand_total?: number | null;
    payment_method?: string | null;
    items?: Array<{ name: string; quantity: number }>;
  } | null>(null);
  const { data: settings } = useSettings();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    control,
  } = useForm<OrderFormInput, unknown, OrderFormData>({
    resolver: zodResolver(orderSchema),
    defaultValues: { payment_method: "pay_on_confirmation" },
  });
  const selectedState = useWatch({ control, name: "state" });
  const deliveryQuote = quoteDelivery(
    parseDeliveryZones(settings?.delivery_zones),
    selectedState,
  );
  const totals = checkoutTotals(totalPrice, deliveryQuote);

  const onSubmit = async (data: OrderFormData) => {
    if (items.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    setIsSubmitting(true);
    try {
      if (await refreshCart()) {
        toast.error(
          "Prices or availability changed. Review your updated cart and submit again.",
        );
        return;
      }
      const orderData = {
        ...data,
        items: items.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
          expected_price: Number(item.product.price),
        })),
      };

      const encoded = JSON.stringify(orderData);
      if (!orderKey.current || orderKey.current.body !== encoded)
        orderKey.current = { key: crypto.randomUUID(), body: encoded };
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": orderKey.current.key,
        },
        body: JSON.stringify(orderData),
      });

      if (res.status === 409) await refreshCart();
      if (!res.ok) {
        const result = await res.json().catch(() => null);
        throw new Error(result?.error || "Failed to submit order");
      }

      const result = await res.json();
      setReceipt({
        ...result.order,
        items: items.map((item) => ({
          name: item.product.name,
          quantity: item.quantity,
        })),
      });
      clearCart();
      toast.success(
        "Order submitted successfully! We will contact you shortly.",
      );
      orderKey.current = null;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to submit order. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (receipt)
    return (
      <section className="container-custom mx-auto max-w-2xl py-16">
        <div className="rounded-2xl border bg-white p-8">
          <h1 className="text-2xl font-bold">Your order request is received</h1>
          <p className="mt-3 text-gray-600">
            Save this reference:{" "}
            <strong className="break-all">{receipt.id}</strong>
          </p>
          <div className="mt-3 space-y-1">
            <p>
              Product subtotal:{" "}
              {formatPrice(Number(receipt.subtotal ?? receipt.total))}
            </p>
            <p>
              Delivery:{" "}
              {receipt.delivery_fee_confirmed
                ? formatPrice(Number(receipt.delivery_fee || 0))
                : "to be confirmed by our team"}
            </p>
            <p className="font-bold">
              Total: {formatPrice(Number(receipt.grand_total ?? receipt.total))}
              {receipt.delivery_fee_confirmed ? "" : " + delivery"}
            </p>
            {receipt.payment_method && (
              <p>
                Payment:{" "}
                {receipt.payment_method.replace(/_/g, " ")}
              </p>
            )}
          </div>
          {receipt.payment_method === "bank_transfer" &&
            settings?.bank_transfer_details && (
              <div className="mt-4 rounded-xl bg-gray-50 p-4">
                <p className="font-semibold">Bank transfer details</p>
                <p className="whitespace-pre-line text-gray-600">
                  {settings.bank_transfer_details}
                </p>
                <p className="mt-2 text-sm text-gray-500">
                  Please wait for our confirmation before transferring, and use
                  your order reference as the transfer narration.
                </p>
              </div>
            )}
          <p className="my-5 text-gray-600">
            This is a request for confirmation, not a payment receipt. Our team
            will confirm availability
            {receipt.delivery_fee_confirmed
              ? " and payment arrangements"
              : ", delivery cost and payment arrangements"}{" "}
            before processing. Fastest confirmation: send us this order on
            WhatsApp.
          </p>
          <div className="flex flex-wrap gap-3">
            {orderConfirmationLink(settings?.whatsapp, {
              id: receipt.id,
              subtotal: receipt.subtotal ?? receipt.total,
              deliveryFee: receipt.delivery_fee,
              deliveryFeeConfirmed: receipt.delivery_fee_confirmed,
              grandTotal: receipt.grand_total ?? receipt.total,
              paymentMethod: receipt.payment_method,
              items: receipt.items,
            }) && (
              <a
                href={
                  orderConfirmationLink(settings?.whatsapp, {
                    id: receipt.id,
                    subtotal: receipt.subtotal ?? receipt.total,
                    deliveryFee: receipt.delivery_fee,
                    deliveryFeeConfirmed: receipt.delivery_fee_confirmed,
                    grandTotal: receipt.grand_total ?? receipt.total,
                    paymentMethod: receipt.payment_method,
                    items: receipt.items,
                  })!
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-xl bg-green-600 px-6 py-3 font-semibold text-white"
              >
                Confirm on WhatsApp
              </a>
            )}
            <Link href="/products" className="btn-primary">
              Continue browsing
            </Link>
          </div>
        </div>
      </section>
    );

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-6">
            <ShoppingBag className="w-12 h-12 text-gray-400" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Your Cart is Empty
          </h1>
          <p className="text-gray-500 mb-6">
            Looks like you haven&apos;t added anything yet.
          </p>
          <Link href="/products">
            <Button variant="primary" size="lg">
              <ArrowLeft className="w-5 h-5 mr-2" />
              Browse Products
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Checkout</h1>

        <div className="grid lg:grid-cols-5 gap-8">
          {/* Order Form */}
          <div className="lg:col-span-3">
            <div className="card p-8">
              <h2 className="text-xl font-bold text-gray-900 mb-6">
                Contact Information
              </h2>
              <form
                id="order-form"
                onSubmit={(event) => {
                  void handleSubmit(onSubmit)(event);
                }}
                className="space-y-6"
              >
                <div className="grid sm:grid-cols-2 gap-6">
                  <Input
                    label="Full Name"
                    placeholder="John Doe"
                    {...register("customer_name")}
                    error={errors.customer_name?.message}
                  />
                  <Input
                    label="Phone Number"
                    type="tel"
                    placeholder="+234 800 000 0000"
                    {...register("customer_phone")}
                    error={errors.customer_phone?.message}
                  />
                </div>
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="john@example.com"
                  {...register("customer_email")}
                  error={errors.customer_email?.message}
                />

                <h2 className="text-xl font-bold text-gray-900 pt-4 border-t border-gray-100">
                  Delivery Information
                </h2>

                <Textarea
                  label="Delivery Address"
                  placeholder="Street, building, landmark..."
                  {...register("customer_address")}
                  error={errors.customer_address?.message}
                />
                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-gray-700">
                      State
                    </label>
                    <select {...register("state")} className="input-field">
                      <option value="">Select State</option>
                      {nigeriaStates.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>
                    {errors.state && (
                      <p className="text-sm text-red-500">
                        {errors.state.message}
                      </p>
                    )}
                  </div>
                  <Input
                    label="City"
                    placeholder="City/LGA"
                    {...register("city")}
                    error={errors.city?.message}
                  />
                </div>
                <fieldset className="space-y-2">
                  <legend className="block text-sm font-medium text-gray-700">
                    Payment method
                  </legend>
                  {PAYMENT_METHODS.map((method) => (
                    <label
                      key={method}
                      className="flex items-center gap-2 text-sm text-gray-700"
                    >
                      <input
                        type="radio"
                        value={method}
                        {...register("payment_method")}
                      />
                      {PAYMENT_METHOD_LABELS[method]}
                    </label>
                  ))}
                  <p className="text-xs text-gray-400">
                    We confirm availability
                    {totals.deliveryConfirmed
                      ? " and payment"
                      : ", delivery cost and payment"}{" "}
                    with you before fulfilment. Please do not transfer money
                    until we confirm.
                  </p>
                </fieldset>
                <Textarea
                  label="Order Notes (Optional)"
                  placeholder="Any special instructions..."
                  {...register("notes")}
                />
              </form>
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-2">
            <div className="card p-8 sticky top-24">
              <h2 className="text-xl font-bold text-gray-900 mb-6">
                Order Summary ({totalItems} item{totalItems !== 1 ? "s" : ""})
              </h2>

              <div className="space-y-4 mb-6 max-h-96 overflow-y-auto">
                {items.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex gap-4 p-3 rounded-xl bg-gray-50"
                  >
                    <div className="w-16 h-16 rounded-xl bg-gray-200 overflow-hidden flex-shrink-0">
                      {item.product.images?.[0] ? (
                        <OptimizedImage
                          src={item.product.images[0]}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <PlaceholderImage className="rounded-xl" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 text-sm line-clamp-1">
                        {item.product.name}
                      </p>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {formatPrice(item.product.price)}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                          <button
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity - 1)
                            }
                            className="p-1 hover:bg-gray-100"
                            disabled={item.quantity <= 1}
                            aria-label="Reduce quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-sm font-medium min-w-[20px] text-center">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity + 1)
                            }
                            className="p-1 hover:bg-gray-100"
                            aria-label="Add"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(item.product.id)}
                          className="p-1 hover:bg-red-50 rounded text-gray-400 hover:text-red-500"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Subtotal</span>
                  <span className="font-medium">{formatPrice(totalPrice)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">
                    Delivery
                    {deliveryQuote.zoneName
                      ? ` (${deliveryQuote.zoneName})`
                      : ""}
                  </span>
                  <span className="font-medium">
                    {totals.deliveryConfirmed
                      ? formatPrice(totals.deliveryFee || 0)
                      : selectedState
                        ? "Confirmed by our team"
                        : "Select your state"}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-gray-100 pt-3">
                  <span>Total</span>
                  <span className="text-blue-600">
                    {formatPrice(totals.grandTotal)}
                    {totals.deliveryConfirmed ? "" : " + delivery"}
                  </span>
                </div>
              </div>

              <Button
                variant="primary"
                size="lg"
                className="w-full mt-6"
                type="submit"
                form="order-form"
                loading={isSubmitting}
              >
                <Send className="w-5 h-5 mr-2" />
                Request order confirmation
              </Button>

              <p className="text-xs text-gray-400 text-center mt-4">
                By submitting, you agree to our{" "}
                <Link href="/terms" className="underline">
                  terms and conditions
                </Link>
                . Availability and payment are confirmed before fulfilment; delivery is included above where a zone fee is shown.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
