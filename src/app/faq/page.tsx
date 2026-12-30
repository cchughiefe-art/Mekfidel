"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { ArrowRight, ChevronDown, HelpCircle, Search } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { DEFAULT_FAQS } from "@/lib/site/faq-content";


export default function FAQPage() {
  const supabase = createClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [openItems, setOpenItems] = useState<Set<number>>(new Set());

  // Try to get FAQs from DB, fall back to defaults
  const { data: dbFaqs } = useQuery({
    queryKey: ["faqs"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("faqs")
        .select("*")
        .eq("is_published", true)
        .order("sort_order")
        .limit(100);
      if (queryError1) throw queryError1;
      return data;
    },
  });

  const faqs = dbFaqs?.length
    ? dbFaqs.map((faq: { question: string; answer: string }) => ({
        question: faq.question,
        answer: faq.answer,
      }))
    : DEFAULT_FAQS;

  const filteredFaqs = faqs.filter(
    (faq) =>
      !searchQuery ||
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const toggleItem = (index: number) => {
    const newOpen = new Set(openItems);
    if (newOpen.has(index)) {
      newOpen.delete(index);
    } else {
      newOpen.add(index);
    }
    setOpenItems(newOpen);
  };

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="gradient-hero py-16 md:py-24">
        <div className="container-custom text-center">
          <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-3xl border border-white/15 bg-white/10 backdrop-blur-sm"><HelpCircle className="h-8 w-8 text-blue-100" aria-hidden="true" /></span>
          <h1 className="mb-5 text-display-sm font-bold text-white sm:text-5xl lg:text-display">
            Frequently Asked Questions
          </h1>
          <p className="mx-auto mb-8 max-w-2xl text-lead text-blue-50">
            Find answers to common questions about our products and services.
          </p>
          <div className="relative max-w-md mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white" aria-hidden="true" />
            <label className="sr-only" htmlFor="faq-search">Search FAQs</label>
            <input
              id="faq-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search FAQs..."
              className="min-h-[52px] w-full rounded-2xl border border-white/20 bg-white/10 py-3 pl-12 pr-4 text-white backdrop-blur-sm transition placeholder:text-blue-100 hover:border-white/35 focus:border-white/50 focus:outline-none focus:ring-4 focus:ring-white/15"
            />
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="section-padding">
        <div className="container-custom max-w-3xl">
          <div className="space-y-3">
            {filteredFaqs.length === 0 ? (
              <div className="text-center py-12">
                <p className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-slate-600">No FAQs match your search. Try different words, or contact the shop and we will help.</p>
              </div>
            ) : (
              filteredFaqs.map((faq, index) => (
                <div
                  key={index}
                  className="card overflow-hidden transition duration-200 hover:border-blue-200"
                >
                  <button
                    onClick={() => toggleItem(index)}
                    aria-expanded={openItems.has(index)}
                    aria-controls={`faq-panel-${index}`}
                    className="flex min-h-[64px] w-full items-center justify-between gap-4 p-5 text-left sm:p-6"
                  >
                    <span className="font-bold text-slate-900">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-5 w-5 shrink-0 text-blue-700 transition-transform duration-200",
                        openItems.has(index) && "rotate-180",
                      )}
                    />
                  </button>
                  <div
                    id={`faq-panel-${index}`}
                    className={cn(
                      "overflow-hidden transition-all duration-300",
                      openItems.has(index)
                        ? "max-h-96 opacity-100"
                        : "max-h-0 opacity-0",
                    )}
                  >
                    <div className="px-5 pb-6 sm:px-6">
                      <div className="mb-4 h-px w-full bg-slate-100" />
                      <p className="leading-relaxed text-slate-600">
                        {faq.answer}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="card mt-10 flex flex-col items-start justify-between gap-5 p-7 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-slate-900">Still not sure?</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Send us your phone model and the part you need — we confirm
                the right fit and delivery before you pay.
              </p>
            </div>
            <Link href="/contact" className="btn-primary shrink-0">
              Contact the shop
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
