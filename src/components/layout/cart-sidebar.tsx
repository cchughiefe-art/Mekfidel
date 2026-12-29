"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useCart } from "@/providers/cart-provider";
import { formatPrice } from "@/lib/utils/format";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2";

export function CartSidebar() {
  const {
    items,
    isOpen,
    closeCart,
    totalPrice,
    totalItems,
    updateQuantity,
    removeItem,
  } = useCart();
  const router = useRouter();
  const handleCheckout = () => {
    if (items.length === 0) return;

    closeCart();
    router.push("/cart");
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeCart}
      title={`Your cart (${totalItems})`}
      size="lg"
    >
      <div className="flex flex-col">
        {/* Items */}
        <div className="flex-1">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-2 py-10 text-center">
              <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-primary-50 ring-1 ring-primary-100">
                <ShoppingBag
                  className="h-9 w-9 text-primary-700"
                  aria-hidden="true"
                />
              </div>
              {/* The modal title is this drawer's single heading. */}
              <p className="font-display text-lg font-bold text-ink-950">
                Your cart is empty
              </p>
              <p className="mb-7 mt-1.5 max-w-xs text-sm leading-relaxed text-stone-500">
                Add some products to get started. We confirm availability,
                delivery and payment before you pay.
              </p>
              <button
                type="button"
                onClick={closeCart}
                className={`inline-flex items-center justify-center rounded-2xl bg-ink-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-primary-700 ${focusRing}`}
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li
                  key={item.product.id}
                  className="flex gap-3.5 rounded-3xl bg-stone-50 p-3 ring-1 ring-ink-950/5 sm:gap-4 sm:p-3.5"
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-primary-50 ring-1 ring-ink-950/5">
                    {item.product.images?.[0] ? (
                      <OptimizedImage
                        src={item.product.images[0]}
                        alt={item.product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-stone-400">
                        <ShoppingBag className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${item.product.slug}`}
                      onClick={closeCart}
                      className={`line-clamp-2 rounded-md text-sm font-semibold leading-snug text-ink-950 transition-colors hover:text-primary-700 ${focusRing}`}
                    >
                      {item.product.name}
                    </Link>
                    <p className="mt-1 text-sm text-stone-500">
                      {formatPrice(item.product.price)} each
                    </p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center overflow-hidden rounded-full bg-white ring-1 ring-stone-200">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.quantity <= 1) {
                              removeItem(item.product.id);
                            } else {
                              updateQuantity(
                                item.product.id,
                                item.quantity - 1,
                              );
                            }
                          }}
                          className={`p-2 text-ink-800 transition hover:bg-primary-50 ${focusRing}`}
                          aria-label={`Decrease quantity of ${item.product.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span
                          className="min-w-[28px] text-center text-sm font-bold text-ink-950"
                          aria-label={`Quantity: ${item.quantity}`}
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.product.id, item.quantity + 1)
                          }
                          className={`p-2 text-ink-800 transition hover:bg-primary-50 ${focusRing}`}
                          aria-label={`Increase quantity of ${item.product.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="font-display text-sm font-bold tracking-tight text-ink-950">
                        {formatPrice(item.product.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          removeItem(item.product.id);
                          toast.success("Item removed from cart");
                        }}
                        className={`rounded-full p-2 text-stone-400 transition hover:bg-red-50 hover:text-red-600 ${focusRing}`}
                        aria-label={`Remove ${item.product.name} from cart`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="mt-5 space-y-4 border-t border-stone-100 pt-5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-semibold text-stone-500">
                Subtotal
              </span>
              <span className="font-display text-2xl font-bold tracking-tight text-ink-950">
                {formatPrice(totalPrice)}
              </span>
            </div>
            <p className="flex items-start gap-2 rounded-2xl bg-primary-50 px-3.5 py-3 text-xs leading-relaxed text-ink-800 ring-1 ring-primary-100">
              <Truck
                className="mt-0.5 h-4 w-4 shrink-0 text-primary-700"
                aria-hidden="true"
              />
              <span>
                Delivery cost depends on the size and quantity of your order
                and is confirmed by our team before payment.
              </span>
            </p>
            <button
              type="button"
              onClick={handleCheckout}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary-600 px-6 py-4 text-base font-bold text-white shadow-sm transition hover:bg-primary-700 active:bg-primary-800 ${focusRing}`}
            >
              Review order request
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={closeCart}
              className={`w-full rounded-2xl px-6 py-2 text-sm font-semibold text-ink-800 transition hover:bg-stone-50 hover:text-primary-700 ${focusRing}`}
            >
              Continue shopping
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
