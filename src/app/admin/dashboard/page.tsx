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
        .select("id,customer_name,customer_phone,total,grand_total,status,created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      if (queryError1) throw queryError1;

      const { data: shopSettings } = await supabase
        .from("settings")
        .select(
          "whatsapp,phone,delivery_zones",
        )
        .limit(1)
        .maybeSingle();

      // Bank/notification fields are admin-private; prefer that endpoint so
      // the checklist stays accurate after they move off the public row.
      let privateSettings: {
        bank_transfer_details?: string | null;
        notification_email?: string | null;
        telegram_chat_id?: string | null;
      } | null = null;
      try {
        const response = await fetch("/api/admin/private-settings");
        if (response.ok) {
          const payload = await response.json();
          privateSettings = payload.settings ?? payload.data ?? payload;
        }
      } catch {
        privateSettings = null;
      }

      const { data: lowStock, error: queryError2 } = await supabase
        .from("products")
        .select("id,name,sku,stock")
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
        privateSettings,
      };
    },
  });

  if (isLoading)
    return (
      <p role="status" className="card p-8 font-medium text-slate-600">
        Loading your business overview…
      </p>
    );
  const cards = [
    {
      title: "Total Products",
      value: stats?.productsCount || 0,
      icon: Package,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Total Orders",
      value: stats?.ordersCount || 0,
      icon: ShoppingCart,
      color: "bg-green-50 text-green-600",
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
      color: "bg-yellow-50 text-yellow-600",
    },
  ];

  return (
    <div className="space-y-8">
      <section className="gradient-hero overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
          Your workspace
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          What would you like to do?
        </h1>
        <p className="mt-2 max-w-xl text-sm text-slate-300">
          Use a quick action below, find a control in the menu, or describe a
          change to your AI assistant.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/admin/products/new"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-white px-4 py-3 text-sm font-semibold text-blue-900 shadow-lift transition hover:bg-blue-50"
          >
            Add a product
          </Link>
          <Link
            href="/admin/orders"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-white/25 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Review orders
          </Link>
          <Link
            href="/admin/ai-assistant"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-cta transition hover:bg-blue-500"
          >
            Ask your assistant
          </Link>
          <Link
            href="/admin/homepage"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-white/25 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Edit homepage
          </Link>
        </div>
      </section>
      {(() => {
        const s = stats?.shopSettings;
        const priv = stats?.privateSettings;
        const bankDetails = priv?.bank_transfer_details;
        const notifyEmail = priv?.notification_email;
        const telegramId = priv?.telegram_chat_id;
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
            done: Boolean(bankDetails?.trim()),
            label: "Bank transfer details shown after checkout",
            href: "/admin/settings",
            hint: "Business settings → Delivery & Payment (empty = share privately)",
          },
          {
            done: Boolean(notifyEmail?.trim() || telegramId?.trim()),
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
          <section className="card border-amber-200 bg-amber-50/70 p-6">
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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="mt-1 text-slate-600">Overview of your store</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="card card-hover p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ring-inset ring-slate-900/5 ${card.color}`}
                >
                  <Icon className="w-6 h-6" />
                </div>
              </div>
              <p className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">{card.value}</p>
              <p className="mt-1 text-sm font-medium text-slate-600">{card.title}</p>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Recent Orders */}
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">Recent Orders</h2>
          </div>
          <div className="p-6">
            {!stats?.recentOrders || stats.recentOrders.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-slate-600">No orders yet</p>
            ) : (
              <div className="space-y-4">
                {stats.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between gap-4 rounded-xl p-3 transition hover:bg-blue-50/60"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {order.customer_name}
                      </p>
                      <p className="text-sm text-slate-600">
                        {order.customer_phone}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{formatPrice(order.grand_total ?? order.total)}</p>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          order.status === "pending"
                            ? "bg-yellow-100 text-yellow-800"
                            : order.status === "confirmed"
                              ? "bg-blue-100 text-blue-800"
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
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Low Stock Alerts
            </h2>
          </div>
          <div className="p-6">
            {!stats?.lowStockProducts || stats.lowStockProducts.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-slate-600">
                All products have sufficient stock
              </p>
            ) : (
              <div className="space-y-4">
                {stats.lowStockProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-4 rounded-xl p-3 transition hover:bg-blue-50/60"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {product.name}
                      </p>
                      <p className="text-sm text-slate-600">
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
