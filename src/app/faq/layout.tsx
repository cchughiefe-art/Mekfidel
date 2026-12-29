import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers about ordering, delivery, payment, returns and screen compatibility at Mekfidel.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
