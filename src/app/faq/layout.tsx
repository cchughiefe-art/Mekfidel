import type { Metadata } from "next";
import type { ReactNode } from "react";
import { publicClient, safePublicQuery } from "@/lib/supabase/public";
import { DEFAULT_FAQS } from "@/lib/site/faq-content";
import { faqLd, jsonLdScript } from "@/lib/site/seo";

// ISR: refresh CMS-backed content at most every 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers about ordering, delivery, payment, returns and screen compatibility at Mekfidel.",
  alternates: { canonical: "/faq" },
};

export default async function Layout({ children }: { children: ReactNode }) {
  const { data } = await safePublicQuery(
    publicClient()
      .from("faqs")
      .select("question, answer")
      .eq("is_published", true)
      .order("sort_order")
      .limit(100),
    [],
  );
  const faqs = data?.length ? data : DEFAULT_FAQS;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(faqLd(faqs)) }}
      />
      {children}
    </>
  );
}
