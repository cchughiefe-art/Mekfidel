import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Our Services",
  description: "Screen compatibility guidance, wholesale supply and nationwide delivery from Mekfidel Communication Ltd.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
