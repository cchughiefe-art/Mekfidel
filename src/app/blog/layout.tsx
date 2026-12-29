import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Blog",
  description: "Guides on phone screens, repair tools and spare parts from Mekfidel Communication Ltd.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
