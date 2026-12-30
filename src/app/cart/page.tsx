"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useRef, useState } from "react";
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
    pendingOrderKey,
    clearPendingOrderKey,
  } = useCart();
  const [receipt, setReceipt] = useState<{
    id: string;
    total: number;
    subtotal?: number | null;
    delivery_fee?: number | null;
    delivery_fee_confirmed?: boolean | null;
    grand_total?: number | null;
    payment_method?: string | null;
    bank_transfer_details?: string | null;
    items?: Array<{ name: string; quantity: number }>;
  } | null>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);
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
        // Honeypot: hidden field, always empty for real customers.
        website: honeypotRef.current?.value || "",
        items: items.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
          expected_price: Number(item.product.price),
        })),
      };

      const encoded = JSON.stringify(orderData);
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": pendingOrderKey(encoded),
        },
        body: encoded,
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
      clearPendingOrderKey();
      toast.success(
        "Order submitted successfully! We will contact you shortly.",
      );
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
        <div className="card relative overflow-hidden p-8 before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-gradient-to-r before:from-blue-600 before:to-red-600 sm:p-10">
          <p className="eyebrow mb-3">Order request</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Your order request is received</h1>
          <p className="mt-3 text-slate-600">
            Save this reference:{" "}
            <strong className="break-all rounded-lg bg-slate-100 px-2 py-1 font-mono text-sm text-slate-900">{receipt.id}</strong>
          </p>
          <div className="mt-5 space-y-2 rounded-2xl bg-slate-50 p-5 tabular-nums text-slate-700 ring-1 ring-inset ring-slate-100">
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
            receipt.bank_transfer_details && (
              <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
                <p className="font-semibold">Bank transfer details</p>
                <p className="whitespace-pre-line text-slate-600">
                  {receipt.bank_transfer_details}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Please wait for our confirmation before transferring, and use
                  your order reference as the transfer narration.
                </p>
              </div>
            )}
          <p className="my-5 text-slate-600">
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
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-green-700 px-6 py-3 font-semibold text-white transition hover:bg-green-800 active:scale-[0.98]"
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
      <div className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-4 py-16">
        <div className="card w-full max-w-lg p-10 text-center">
          <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100">
            <ShoppingBag className="h-12 w-12" aria-hidden="true" />
          </div>
          <h1 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">
            Your Cart is Empty
          </h1>
          <p className="mb-6 leading-relaxed text-slate-600">
            Looks like you haven&apos;t added anything yet. Browse screens,
            tools and spare parts — we confirm fit and delivery before you
            pay.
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
    <div className="min-h-screen bg-slate-50">
      <div className="container-custom py-10">
        <p className="eyebrow mb-3">Order request</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Checkout</h1>
        <ol className="mb-10 mt-6 grid gap-3 text-sm sm:grid-cols-3" aria-label="How checkout works">
          {[
            "1 · Send your order request",
            "2 · We confirm part, delivery & payment",
            "3 · Pay only after confirmation",
          ].map((step, index) => (
            <li
              key={step}
              className={`rounded-xl px-4 py-3 font-semibold ring-1 ring-inset ${
                index === 0
                  ? "bg-blue-600 text-white ring-blue-600"
                  : "bg-white text-slate-700 ring-slate-200"
              }`}
              aria-current={index === 0 ? "step" : undefined}
            >
              {step}
            </li>
          ))}
        </ol>

        <div className="grid lg:grid-cols-5 gap-8">
          {/* Order Form */}
          <div className="lg:col-span-3">
            <div className="card p-6 sm:p-8">
              <h2 className="mb-6 text-xl font-bold tracking-tight text-slate-900">
                Contact Information
              </h2>
              <form
                id="order-form"
                onSubmit={(event) => {
                  void handleSubmit(onSubmit)(event);
                }}
                className="space-y-6"
              >
                <input
                  ref={honeypotRef}
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />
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

                <h2 className="border-t border-slate-100 pt-6 text-xl font-bold tracking-tight text-slate-900">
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
                    <label className="block text-sm font-semibold text-slate-800">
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
                      <p className="text-sm font-medium text-red-700" role="alert">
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
                  <legend className="block text-sm font-semibold text-slate-800">
                    Payment method
                  </legend>
                  {PAYMENT_METHODS.map((method) => (
                    <label
                      key={method}
                      className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50 has-[:checked]:text-blue-900 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue-600/15"
                    >
                      <input
                        type="radio"
                        value={method}
                        className="h-4 w-4 shrink-0 accent-blue-600"
                        {...register("payment_method")}
                      />
                      {PAYMENT_METHOD_LABELS[method]}
                    </label>
                  ))}
                  <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900 ring-1 ring-inset ring-amber-100">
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
            <div className="card sticky top-24 overflow-hidden p-6 sm:p-8">
              <h2 className="mb-6 text-xl font-bold tracking-tight text-slate-900">
                Order Summary ({totalItems} item{totalItems !== 1 ? "s" : ""})
              </h2>

              <div className="space-y-4 mb-6 max-h-96 overflow-y-auto">
                {items.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex gap-4 rounded-2xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-100"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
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
                      <p className="font-medium text-slate-900 text-sm line-clamp-1">
                        {item.product.name}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-600">
                        {formatPrice(item.product.price)}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white">
                          <button
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity - 1)
                            }
                            className="flex h-9 w-9 items-center justify-center text-slate-700 transition hover:bg-blue-50 hover:text-blue-700 disabled:opacity-40"
                            disabled={item.quantity <= 1}
                            aria-label="Reduce quantity"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="min-w-[28px] px-1 text-center text-sm font-bold tabular-nums" aria-live="polite">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity + 1)
                            }
                            className="flex h-9 w-9 items-center justify-center text-slate-700 transition hover:bg-blue-50 hover:text-blue-700 disabled:opacity-40"
                            aria-label="Add"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(item.product.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-700"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-semibold tabular-nums">{formatPrice(totalPrice)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">
                    Delivery
                    {deliveryQuote.zoneName
                      ? ` (${deliveryQuote.zoneName})`
                      : ""}
                  </span>
                  <span className="text-right font-semibold tabular-nums">
                    {totals.deliveryConfirmed
                      ? formatPrice(totals.deliveryFee || 0)
                      : selectedState
                        ? "Confirmed by our team"
                        : "Select your state"}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-slate-100 pt-4 text-lg font-bold">
                  <span>Total</span>
                  <span className="text-right tabular-nums text-blue-800">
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

              <p className="mt-4 text-center text-xs leading-relaxed text-slate-600">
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
