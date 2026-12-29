import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Cart & Checkout",
  description: "Review your Mekfidel order, choose delivery and payment, and request confirmation.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
