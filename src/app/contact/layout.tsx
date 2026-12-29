import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact Mekfidel Communication Ltd at Alaba International Market, Lagos for screens, parts and tools.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
