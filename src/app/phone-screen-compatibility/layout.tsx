import type { Metadata } from "next";
import type { ReactNode } from "react";
// ISR: refresh CMS-backed content at most every 5 minutes.
export const revalidate = 300;


export const metadata: Metadata = {
  title: "Phone Screen Compatibility Checker",
  description: "Check which replacement screen fits your phone model before you order.",
  alternates: { canonical: "/phone-screen-compatibility" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
