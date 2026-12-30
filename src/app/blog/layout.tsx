import type { Metadata } from "next";
import type { ReactNode } from "react";
// ISR: refresh CMS-backed content at most every 5 minutes.
export const revalidate = 300;


export const metadata: Metadata = {
  title: "Blog",
  description: "Guides on phone screens, repair tools and spare parts from Mekfidel Communication Ltd.",
  alternates: { canonical: "/blog" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
