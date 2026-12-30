"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useCart } from "@/providers/cart-provider";
import { formatPrice } from "@/lib/utils/format";
import { Plus, Minus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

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
      <div className="flex flex-col h-full">
        {/* Items */}
        <div className="flex-1 overflow-y-auto p-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100">
                <ShoppingBag className="h-10 w-10" aria-hidden="true" />
              </div>
              <h3 className="mb-1 text-lg font-bold text-slate-900">
                Your cart is empty
              </h3>
              <p className="mb-6 max-w-xs text-sm leading-relaxed text-slate-600">
                Add some products to get started.
              </p>
              <Button variant="primary" onClick={closeCart}>
                Continue Shopping
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.product.id}
                  className="flex gap-4 rounded-2xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-100"
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
                    {item.product.images?.[0] ? (
                      <OptimizedImage
                        src={item.product.images[0]}
                        alt={item.product.name}
                        width={160}
                        height={160}
                        sizes="80px"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-600">
                        <ShoppingBag className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/products/${item.product.slug}`}
                      onClick={closeCart}
                      className="line-clamp-1 font-semibold text-slate-900 transition-colors hover:text-blue-700"
                    >
                      {item.product.name}
                    </Link>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-600">
                      {formatPrice(item.product.price)}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white">
                        <button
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
                          className="flex h-9 w-9 items-center justify-center text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                          aria-label={`Decrease quantity of ${item.product.name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[28px] px-1 text-center text-sm font-bold tabular-nums" aria-live="polite">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            updateQuantity(item.product.id, item.quantity + 1)
                          }
                          className="flex h-9 w-9 items-center justify-center text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                          aria-label={`Increase quantity of ${item.product.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        onClick={() => {
                          removeItem(item.product.id);
                          toast.success("Item removed from cart");
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-700"
                        aria-label={`Remove ${item.product.name} from cart`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="-mx-5 -mb-5 mt-2 space-y-4 border-t border-slate-100 bg-slate-50/70 p-6 sm:-mx-6 sm:-mb-6">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-600">Subtotal</span>
              <span className="text-xl font-bold tabular-nums text-slate-900">
                {formatPrice(totalPrice)}
              </span>
            </div>
            <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-900 ring-1 ring-inset ring-blue-100">
              Delivery is confirmed by size, quantity and location — no
              delivery payment is taken until you agree to the fee.
            </p>
            <Button
              variant="primary"
              className="w-full"
              size="lg"
              onClick={handleCheckout}
            >
              Review order request
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
