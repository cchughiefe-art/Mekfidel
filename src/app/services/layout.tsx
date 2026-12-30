import type { Metadata } from "next";
import type { ReactNode } from "react";
// ISR: refresh CMS-backed content at most every 5 minutes.
export const revalidate = 300;


export const metadata: Metadata = {
  title: "Our Services",
  description: "Screen compatibility guidance, wholesale supply and nationwide delivery from Mekfidel Communication Ltd.",
  alternates: { canonical: "/services" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
