"use client";

import { PageText } from "@/components/layout/page-text";
import { ContentSync } from "@/components/layout/content-sync";
import { QueryProvider } from "@/providers/query-provider";
import { ToastProvider } from "@/providers/toast-provider";
import { CartProvider } from "@/providers/cart-provider";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

// Code-split the overlays/floats: they are not needed for first paint.
const CartSidebar = dynamic(
  () => import("@/components/layout/cart-sidebar").then((m) => m.CartSidebar),
  { ssr: false },
);
const WhatsAppButton = dynamic(
  () =>
    import("@/components/layout/whatsapp-button").then((m) => m.WhatsAppButton),
  { ssr: false },
);

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin =
    pathname?.startsWith("/admin") || pathname?.startsWith("/auth");

  return (
    <QueryProvider>
      <CartProvider>
        <ToastProvider />
        <ContentSync />
        {!isAdmin && (
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>
        )}
        {!isAdmin && <Header />}
        <main id="main-content" className={isAdmin ? "" : "min-h-screen"}>
          {!isAdmin && <PageText placement="top" />}
          {children}
          {!isAdmin && <PageText placement="bottom" />}
        </main>
        {!isAdmin && <Footer />}
        {!isAdmin && <WhatsAppButton />}
        {!isAdmin && <CartSidebar />}
      </CartProvider>
    </QueryProvider>
  );
}
