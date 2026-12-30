import type { Metadata } from "next";
import type { ReactNode } from "react";
// ISR: refresh CMS-backed content at most every 5 minutes.
export const revalidate = 300;


export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact Mekfidel Communication Ltd at Alaba International Market, Lagos for screens, parts and tools.",
  alternates: { canonical: "/contact" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
