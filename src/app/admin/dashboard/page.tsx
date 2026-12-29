"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/utils/format";
import {
  Package,
  ShoppingCart,
  Users,
  AlertCircle,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { isUsablePhone } from "@/lib/site/contact";

export default function AdminDashboard() {
  const supabase = createClient();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: async () => {
      const counts = await Promise.all([
        supabase.from("products").select("*", { count: "exact", head: true }),
        supabase.from("orders").select("*", { count: "exact", head: true }),
        supabase.from("customers").select("*", { count: "exact", head: true }),
        supabase
          .from("orders")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending"),
      ]);
      if (counts.some((result) => result.error))
        throw new Error("Dashboard counts could not be loaded");
      const [products, orders, customers, pendingOrders] = counts.map(
        (result) => result.count,
      );

      const { data: recentOrders, error: queryError1 } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5);
      if (queryError1) throw queryError1;

      const { data: shopSettings } = await supabase
        .from("settings")
        .select(
          "whatsapp,phone,delivery_zones,bank_transfer_details,notification_email,telegram_chat_id",
        )
        .limit(1)
        .maybeSingle();

      const { data: lowStock, error: queryError2 } = await supabase
        .from("products")
        .select("*")
        .lte("stock", 5)
        .eq("is_active", true)
        .limit(5);
      if (queryError2) throw queryError2;

      return {
        productsCount: products || 0,
        ordersCount: orders || 0,
        customersCount: customers || 0,
        pendingOrders: pendingOrders || 0,
        recentOrders: recentOrders || [],
        lowStockProducts: lowStock || [],
        shopSettings: shopSettings || null,
      };
    },
  });

  if (isLoading)
    return (
      <p role="status" className="p-8 text-gray-500">
        Loading your business overview…
      </p>
    );
  const cards = [
    {
      title: "Total Products",
      value: stats?.productsCount || 0,
      icon: Package,
      color: "bg-primary-50 text-primary-600",
    },
    {
      title: "Total Orders",
      value: stats?.ordersCount || 0,
      icon: ShoppingCart,
      color: "bg-primary-50 text-primary-600",
    },
    {
      title: "Customers",
      value: stats?.customersCount || 0,
      icon: Users,
      color: "bg-purple-50 text-purple-600",
    },
    {
      title: "Pending Orders",
      value: stats?.pendingOrders || 0,
      icon: AlertCircle,
      color: "bg-accent-50 text-accent-600",
    },
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-ink-950 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary-300">
          Your workspace
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
          What would you like to do?
        </h1>
        <p className="mt-2 max-w-xl text-sm text-ink-200">
          Use a quick action below, find a control in the menu, or describe a
          change to your AI assistant.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/admin/products/new"
            className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-950"
          >
            Add a product
          </Link>
          <Link
            href="/admin/orders"
            className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-semibold"
          >
            Review orders
          </Link>
          <Link
            href="/admin/ai-assistant"
            className="rounded-xl bg-primary-600 px-4 py-3 text-sm font-semibold"
          >
            Ask your assistant
          </Link>
          <Link
            href="/admin/homepage"
            className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-semibold"
          >
            Edit homepage
          </Link>
        </div>
      </section>
      {(() => {
        const s = stats?.shopSettings;
        const zones = Array.isArray(s?.delivery_zones)
          ? s.delivery_zones
          : [];
        const checks = [
          {
            done: isUsablePhone(s?.whatsapp) || isUsablePhone(s?.phone),
            label: "WhatsApp / phone number customers can reach",
            href: "/admin/settings",
            hint: "Business settings → contact details",
          },
          {
            done: zones.length > 0,
            label: "Delivery fees by state/zone",
            href: "/admin/settings",
            hint: "Business settings → Delivery & Payment (empty = confirm each fee manually)",
          },
          {
            done: Boolean(s?.bank_transfer_details?.trim()),
            label: "Bank transfer details shown after checkout",
            href: "/admin/settings",
            hint: "Business settings → Delivery & Payment (empty = share privately)",
          },
          {
            done: Boolean(
              s?.notification_email?.trim() || s?.telegram_chat_id?.trim(),
            ),
            label: "New-order alerts (email or Telegram)",
            href: "/admin/settings",
            hint: "Business settings → Order notifications",
          },
          {
            done: (stats?.productsCount || 0) > 0,
            label: "Products in the catalogue",
            href: "/admin/products",
            hint: "Shop & orders → Products",
          },
        ];
        const remaining = checks.filter((c) => !c.done);
        if (!remaining.length) return null;
        return (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="text-lg font-bold text-amber-900">
              Finish setting up your shop ({remaining.length} left)
            </h2>
            <p className="mt-1 text-sm text-amber-800">
              Everything below is editable here in admin — no code needed.
            </p>
            <ul className="mt-4 space-y-3">
              {checks.map((check) => (
                <li key={check.label} className="flex items-start gap-3">
                  {check.done ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                  ) : (
                    <Circle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                  )}
                  <div className="text-sm">
                    <Link
                      href={check.href}
                      className="font-semibold text-slate-900 underline-offset-2 hover:underline"
                    >
                      {check.label}
                    </Link>
                    <p className="text-slate-600">{check.hint}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })()}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">Overview of your store</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm"
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`w-12 h-12 rounded-xl ${card.color} flex items-center justify-center`}
                >
                  <Icon className="w-6 h-6" />
                </div>
              </div>
              <p className="text-3xl font-bold text-gray-900">{card.value}</p>
              <p className="text-sm text-gray-500 mt-1">{card.title}</p>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Recent Orders */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-6 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900">Recent Orders</h2>
          </div>
          <div className="p-6">
            {!stats?.recentOrders || stats.recentOrders.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No orders yet</p>
            ) : (
              <div className="space-y-4">
                {stats.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {order.customer_name}
                      </p>
                      <p className="text-sm text-gray-500">
                        {order.customer_phone}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{formatPrice(order.total)}</p>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          order.status === "pending"
                            ? "bg-yellow-100 text-yellow-800"
                            : order.status === "confirmed"
                              ? "bg-primary-100 text-primary-800"
                              : order.status === "delivered"
                                ? "bg-green-100 text-green-800"
                                : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-6 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900">
              Low Stock Alerts
            </h2>
          </div>
          <div className="p-6">
            {!stats?.lowStockProducts || stats.lowStockProducts.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                All products have sufficient stock
              </p>
            ) : (
              <div className="space-y-4">
                {stats.lowStockProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {product.name}
                      </p>
                      <p className="text-sm text-gray-500">
                        SKU: {product.sku}
                      </p>
                    </div>
                    <span
                      className={`font-bold ${product.stock === 0 ? "text-red-600" : "text-yellow-600"}`}
                    >
                      {product.stock} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
