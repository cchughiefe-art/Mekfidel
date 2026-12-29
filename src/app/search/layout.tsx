import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Search",
  description: "Search Mekfidel products and articles.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
