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
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Landmark,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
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
  type PaymentMethod,
} from "@/lib/commerce/delivery";
import { orderConfirmationLink } from "@/lib/site/contact";

type OrderFormData = z.output<typeof orderSchema>;
type OrderFormInput = z.input<typeof orderSchema>;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2";

const PAYMENT_METHOD_DETAILS: Record<
  PaymentMethod,
  { description: string; icon: typeof Landmark }
> = {
  bank_transfer: {
    description:
      "We share our bank details after confirming your order — please wait for that confirmation before transferring.",
    icon: Landmark,
  },
  cash_on_delivery: {
    description: "Pay when your order is delivered to you.",
    icon: Banknote,
  },
  pay_on_confirmation: {
    description:
      "We confirm availability and delivery first, then arrange payment with you.",
    icon: ShieldCheck,
  },
};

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

  if (receipt) {
    const whatsappHref = orderConfirmationLink(settings?.whatsapp, {
      id: receipt.id,
      subtotal: receipt.subtotal ?? receipt.total,
      deliveryFee: receipt.delivery_fee,
      deliveryFeeConfirmed: receipt.delivery_fee_confirmed,
      grandTotal: receipt.grand_total ?? receipt.total,
      paymentMethod: receipt.payment_method,
      items: receipt.items,
    });
    return (
      <div className="min-h-screen bg-[#F6F7F4]">
        <section className="container-custom mx-auto max-w-2xl py-10 sm:py-16">
          <div className="rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-ink-950/5 sm:p-10">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-50 ring-1 ring-primary-100">
              <CheckCircle2
                className="h-8 w-8 text-primary-600"
                aria-hidden="true"
              />
            </div>
            <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-ink-950">
              Your order request is received
            </h1>
            <div className="mt-5 rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-stone-400">
                Save this reference
              </p>
              <strong className="mt-1 block break-all font-display text-lg font-bold text-ink-950">
                {receipt.id}
              </strong>
            </div>

            {receipt.items && receipt.items.length > 0 && (
              <ul className="mt-6 space-y-1.5 text-sm text-stone-600">
                {receipt.items.map((item, index) => (
                  <li key={`${item.name}-${index}`} className="flex gap-2">
                    <span className="font-bold text-primary-700">
                      {item.quantity} ×
                    </span>
                    <span>{item.name}</span>
                  </li>
                ))}
              </ul>
            )}

            <dl className="mt-6 space-y-2.5 border-t border-stone-100 pt-5 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-stone-500">Product subtotal</dt>
                <dd className="font-semibold text-ink-950">
                  {formatPrice(Number(receipt.subtotal ?? receipt.total))}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-stone-500">Delivery</dt>
                <dd className="text-right font-semibold text-ink-950">
                  {receipt.delivery_fee_confirmed
                    ? formatPrice(Number(receipt.delivery_fee || 0))
                    : "To be confirmed by our team"}
                </dd>
              </div>
              {receipt.payment_method && (
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-stone-500">Payment</dt>
                  <dd className="text-right font-semibold capitalize text-ink-950">
                    {receipt.payment_method.replace(/_/g, " ")}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 border-t border-stone-100 pt-3.5">
                <dt className="font-display text-base font-bold text-ink-950">
                  Total
                </dt>
                <dd className="font-display text-2xl font-bold tracking-tight text-ink-950">
                  {formatPrice(Number(receipt.grand_total ?? receipt.total))}
                  {receipt.delivery_fee_confirmed ? "" : " + delivery"}
                </dd>
              </div>
            </dl>

            {receipt.payment_method === "bank_transfer" &&
              settings?.bank_transfer_details && (
                <div className="mt-6 rounded-3xl bg-primary-50 p-5 ring-1 ring-primary-200/70">
                  <p className="font-display font-bold text-ink-950">
                    Bank transfer details
                  </p>
                  <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-600">
                    {settings.bank_transfer_details}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-stone-500">
                    Please wait for our confirmation before transferring, and
                    use your order reference as the transfer narration.
                  </p>
                </div>
              )}
            <p className="my-6 leading-relaxed text-stone-600">
              This is a request for confirmation, not a payment receipt. Our
              team will confirm availability
              {receipt.delivery_fee_confirmed
                ? " and payment arrangements"
                : ", delivery cost and payment arrangements"}{" "}
              before processing. Fastest confirmation: send us this order on
              WhatsApp.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1FA855] px-6 py-3.5 font-bold text-white shadow-sm transition hover:bg-[#178A44] active:bg-[#147A3C] ${focusRing}`}
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Confirm on WhatsApp
                </a>
              )}
              <Link
                href="/products"
                className={`inline-flex items-center justify-center rounded-2xl bg-ink-950 px-6 py-3.5 font-bold text-white transition hover:bg-primary-700 ${focusRing}`}
              >
                Continue browsing
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F4] px-4 py-16">
        <div className="w-full max-w-md rounded-[2rem] border-2 border-dashed border-stone-200 bg-white/70 px-6 py-14 text-center">
          <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-primary-50 ring-1 ring-primary-100">
            <ShoppingBag
              className="h-11 w-11 text-primary-700"
              aria-hidden="true"
            />
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink-950">
            Your Cart is Empty
          </h1>
          <p className="mx-auto mt-2.5 max-w-xs leading-relaxed text-stone-500">
            Looks like you haven&apos;t added anything yet. Browse the
            catalogue and add the parts you need.
          </p>
          <Link
            href="/products"
            className={`mt-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-ink-950 px-7 py-4 font-bold text-white transition hover:bg-primary-700 ${focusRing}`}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            Browse Products
          </Link>
          <p className="mt-6 text-xs leading-relaxed text-stone-400">
            We confirm availability, delivery fee and payment before you pay.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F4]">
      <div className="container-custom py-8 sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary-700">
          Almost there
        </p>
        <h1 className="mt-2.5 font-display text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
          Checkout
        </h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-stone-500">
          Send an order request and we&rsquo;ll confirm availability, the
          delivery fee and payment with you before you pay anything.
        </p>
        <ol className="mt-6 flex flex-wrap items-center gap-2 text-sm font-semibold text-stone-500">
          {["Your details", "Review your order", "We confirm"].map(
            (step, index) => (
              <li key={step} className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-950 font-display text-xs font-bold text-white">
                  {index + 1}
                </span>
                {step}
                {index < 2 && (
                  <span
                    aria-hidden="true"
                    className="mx-1 h-px w-6 bg-stone-300 sm:w-10"
                  />
                )}
              </li>
            ),
          )}
        </ol>

        <div className="mt-8 grid gap-6 lg:grid-cols-5 lg:gap-8">
          {/* Order Form */}
          <div className="lg:col-span-3">
            <div className="rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-ink-950/5 sm:p-8">
              <form
                id="order-form"
                onSubmit={(event) => {
                  void handleSubmit(onSubmit)(event);
                }}
                className="space-y-7"
              >
                <section aria-labelledby="contact-info-heading">
                  <h2
                    id="contact-info-heading"
                    className="flex items-center gap-3 font-display text-xl font-bold tracking-tight text-ink-950"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-50 font-display text-sm font-bold text-primary-700 ring-1 ring-primary-100">
                      1
                    </span>
                    Contact Information
                  </h2>
                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    <Input
                      label="Full Name"
                      placeholder="John Doe"
                      autoComplete="name"
                      {...register("customer_name")}
                      error={errors.customer_name?.message}
                    />
                    <Input
                      label="Phone Number"
                      type="tel"
                      placeholder="+234 800 000 0000"
                      autoComplete="tel"
                      {...register("customer_phone")}
                      error={errors.customer_phone?.message}
                    />
                  </div>
                  <div className="mt-5">
                    <Input
                      label="Email Address"
                      type="email"
                      placeholder="john@example.com"
                      autoComplete="email"
                      {...register("customer_email")}
                      error={errors.customer_email?.message}
                    />
                  </div>
                </section>

                <section
                  aria-labelledby="delivery-info-heading"
                  className="border-t border-stone-100 pt-7"
                >
                  <h2
                    id="delivery-info-heading"
                    className="flex items-center gap-3 font-display text-xl font-bold tracking-tight text-ink-950"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-50 font-display text-sm font-bold text-primary-700 ring-1 ring-primary-100">
                      2
                    </span>
                    Delivery Information
                  </h2>
                  <div className="mt-5 space-y-5">
                    <Textarea
                      label="Delivery Address"
                      placeholder="Street, building, landmark..."
                      autoComplete="street-address"
                      {...register("customer_address")}
                      error={errors.customer_address?.message}
                    />
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="checkout-state"
                          className="block text-sm font-medium text-gray-700"
                        >
                          State
                        </label>
                        <select
                          id="checkout-state"
                          {...register("state")}
                          aria-invalid={!!errors.state}
                          className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-ink-950 transition focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-600/30"
                        >
                          <option value="">Select State</option>
                          {nigeriaStates.map((state) => (
                            <option key={state} value={state}>
                              {state}
                            </option>
                          ))}
                        </select>
                        {errors.state && (
                          <p role="alert" className="mt-1 text-sm text-red-500">
                            {errors.state.message}
                          </p>
                        )}
                      </div>
                      <Input
                        label="City"
                        placeholder="City/LGA"
                        autoComplete="address-level2"
                        {...register("city")}
                        error={errors.city?.message}
                      />
                    </div>
                  </div>
                </section>

                <section
                  aria-labelledby="payment-method-heading"
                  className="border-t border-stone-100 pt-7"
                >
                  <h2
                    id="payment-method-heading"
                    className="flex items-center gap-3 font-display text-xl font-bold tracking-tight text-ink-950"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-50 font-display text-sm font-bold text-primary-700 ring-1 ring-primary-100">
                      3
                    </span>
                    Payment
                  </h2>
                  <fieldset className="mt-5 space-y-3">
                    <legend className="sr-only">Payment method</legend>
                    {PAYMENT_METHODS.map((method) => {
                      const details = PAYMENT_METHOD_DETAILS[method];
                      const Icon = details.icon;
                      return (
                        <label
                          key={method}
                          className="flex cursor-pointer items-start gap-3.5 rounded-3xl bg-stone-50 p-4 ring-1 ring-stone-200 transition hover:ring-primary-400 has-[:checked]:bg-primary-50 has-[:checked]:ring-2 has-[:checked]:ring-primary-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-600 sm:p-5"
                        >
                          <input
                            type="radio"
                            value={method}
                            {...register("payment_method")}
                            className="mt-1 h-4 w-4 shrink-0 accent-primary-600"
                          />
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-primary-700 ring-1 ring-primary-100">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-bold text-ink-950">
                              {PAYMENT_METHOD_LABELS[method]}
                            </span>
                            <span className="mt-0.5 block text-sm leading-relaxed text-stone-500">
                              {details.description}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                    <p className="flex items-start gap-2.5 rounded-2xl bg-primary-50 px-4 py-3.5 text-sm leading-relaxed text-stone-600 ring-1 ring-primary-200/70">
                      <Truck
                        className="mt-0.5 h-5 w-5 shrink-0 text-primary-600"
                        aria-hidden="true"
                      />
                      <span>
                        The delivery fee depends on the size and quantity of
                        your order and your destination
                        {totals.deliveryConfirmed
                          ? " — the zone fee is included in your summary."
                          : ", so we confirm it with you before dispatch."}{" "}
                        We confirm availability
                        {totals.deliveryConfirmed
                          ? " and payment"
                          : ", delivery cost and payment"}{" "}
                        with you before fulfilment. Please do not transfer
                        money until we confirm.
                      </span>
                    </p>
                  </fieldset>
                  <div className="mt-5">
                    <Textarea
                      label="Order Notes (Optional)"
                      placeholder="Any special instructions..."
                      {...register("notes")}
                    />
                  </div>
                </section>
              </form>
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-2">
            <section
              aria-labelledby="order-summary-heading"
              className="rounded-[2rem] bg-ink-950 p-5 text-white shadow-lg sm:p-7 lg:sticky lg:top-24"
            >
              <h2
                id="order-summary-heading"
                className="flex flex-wrap items-center gap-2.5 font-display text-xl font-bold tracking-tight"
              >
                Order Summary
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-accent-400">
                  {totalItems} item{totalItems !== 1 ? "s" : ""}
                </span>
              </h2>

              <ul className="mt-6 max-h-96 space-y-3 overflow-y-auto pr-1">
                {items.map((item) => (
                  <li
                    key={item.product.id}
                    className="flex gap-3.5 rounded-3xl bg-white/[0.06] p-3 ring-1 ring-white/10"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-white/10">
                      {item.product.images?.[0] ? (
                        <OptimizedImage
                          src={item.product.images[0]}
                          alt={item.product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <PlaceholderImage className="rounded-2xl" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">
                        {item.product.name}
                      </p>
                      <p className="mt-1 text-sm text-white/60">
                        {formatPrice(item.product.price)} each
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center overflow-hidden rounded-full bg-white/10 ring-1 ring-white/15">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity - 1)
                            }
                            className={`p-1.5 transition enabled:hover:bg-white/10 disabled:opacity-40 ${focusRing}`}
                            disabled={item.quantity <= 1}
                            aria-label={`Reduce quantity of ${item.product.name}`}
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span
                            className="min-w-[28px] text-center text-sm font-bold"
                            aria-label={`Quantity: ${item.quantity}`}
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity + 1)
                            }
                            className={`p-1.5 transition hover:bg-white/10 ${focusRing}`}
                            aria-label={`Increase quantity of ${item.product.name}`}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <span className="font-display text-sm font-bold tracking-tight text-accent-400">
                          {formatPrice(item.product.price * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.product.id)}
                          className={`rounded-full p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white ${focusRing}`}
                          aria-label={`Remove ${item.product.name} from cart`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <dl className="mt-6 space-y-3 border-t border-white/10 pt-5 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-white/60">Subtotal</dt>
                  <dd className="font-semibold">{formatPrice(totalPrice)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-white/60">
                    Delivery
                    {deliveryQuote.zoneName
                      ? ` (${deliveryQuote.zoneName})`
                      : ""}
                  </dt>
                  <dd className="text-right font-semibold">
                    {totals.deliveryConfirmed
                      ? formatPrice(totals.deliveryFee || 0)
                      : selectedState
                        ? "Confirmed by our team"
                        : "Select your state"}
                  </dd>
                </div>
                {!totals.deliveryConfirmed && (
                  <p className="text-xs leading-relaxed text-white/50">
                    Delivery fee depends on the size and quantity of your
                    order — we confirm it before dispatch, so it isn&rsquo;t
                    included in the total yet.
                  </p>
                )}
                <div className="flex items-baseline justify-between gap-4 border-t border-white/10 pt-4">
                  <dt className="font-display text-base font-bold">Total</dt>
                  <dd className="font-display text-[1.65rem] font-bold leading-none tracking-tight text-accent-400">
                    {formatPrice(totals.grandTotal)}
                    {totals.deliveryConfirmed ? "" : " + delivery"}
                  </dd>
                </div>
              </dl>

              <button
                type="submit"
                form="order-form"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent-400 px-6 py-4 text-base font-bold text-ink-950 shadow-sm transition enabled:hover:bg-accent-500 disabled:cursor-wait disabled:opacity-70 ${focusRing}`}
              >
                {isSubmitting ? (
                  <Loader2
                    className="h-5 w-5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Send className="h-5 w-5" aria-hidden="true" />
                )}
                Request order confirmation
              </button>

              <p className="mt-4 text-center text-xs leading-relaxed text-white/50">
                By submitting, you agree to our{" "}
                <Link
                  href="/terms"
                  className={`rounded-sm font-semibold text-white/80 underline underline-offset-2 transition hover:text-white ${focusRing}`}
                >
                  terms and conditions
                </Link>
                . Availability and payment are confirmed before fulfilment;
                delivery is included above where a zone fee is shown.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
