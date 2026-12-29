"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowRight,
  ChevronDown,
  MessageCircle,
  Search,
  Smartphone,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const defaultFaqs = [
  {
    question: "What products do you sell?",
    answer:
      "We sell phone screens, spare parts, repair tools and accessories, for both retail and wholesale customers.",
  },
  {
    question: "Are your products genuine?",
    answer:
      "We source our screens, parts and tools from established suppliers and check items before dispatch. Ask us about the grade and warranty of a specific item before you pay.",
  },
  {
    question: "Do you offer warranty on products?",
    answer:
      "Warranty depends on the item. Please check the product listing or ask our team for the warranty on a specific part before ordering.",
  },
  {
    question: "Do you offer nationwide delivery?",
    answer:
      "Yes, we deliver to all states in Nigeria. Delivery time depends on your location. We use reliable courier services to ensure your order arrives safely and on time.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "We accept bank transfer, cash on delivery where available, or payment after we confirm your order. Our team confirms payment arrangements with you before fulfilment.",
  },
  {
    question: "Can I return a product?",
    answer:
      "Yes. See our Return Policy page for the returns window and conditions — items must be unused and in their original condition, so please confirm screen compatibility with us before fitting.",
  },
  {
    question: "Do you offer wholesale pricing?",
    answer:
      "Yes, we offer competitive wholesale pricing for retailers and businesses. Contact us with your requirements and we will provide a customized quote.",
  },
  {
    question: "How can I check if a phone screen is compatible with my phone?",
    answer:
      "Use our Phone Screen Compatibility tool to search by brand, model, or screen code. You can also contact us directly and we will help you find the right part.",
  },
  {
    question: "Can I order in bulk?",
    answer:
      "Absolutely! We specialize in wholesale supply of phones, accessories, and spare parts. Contact us for bulk pricing and special arrangements.",
  },
];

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
        .order("sort_order");
      if (queryError1) throw queryError1;
      return data;
    },
  });

  const faqs = dbFaqs?.length
    ? dbFaqs.map((faq: { question: string; answer: string }) => ({
        question: faq.question,
        answer: faq.answer,
      }))
    : defaultFaqs;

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
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-accent-500/10 blur-3xl"
        />
        <div className="container-custom relative py-16 md:py-24">
          <div className="max-w-3xl">
            <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
              <span aria-hidden="true" className="h-px w-10 bg-accent-400" />
              Help centre
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight md:text-6xl">
              Frequently Asked Questions
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
              Find answers to common questions about our products and services.
            </p>
            <div className="relative mt-10 max-w-xl">
              <label htmlFor="faq-search" className="sr-only">
                Search FAQs
              </label>
              <Search
                className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="faq-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search FAQs..."
                className="min-h-[3.5rem] w-full rounded-2xl border border-transparent bg-white py-4 pl-[3.25rem] pr-5 text-ink-950 shadow-2xl placeholder:text-slate-400 focus:border-primary-400 focus:outline-none focus:ring-4 focus:ring-primary-500/30"
              />
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="bg-primary-50/40 py-14 md:py-20">
        <div className="container-custom max-w-3xl">
          <p aria-live="polite" className="mb-6 text-sm font-medium text-slate-500">
            {filteredFaqs.length} question{filteredFaqs.length !== 1 ? "s" : ""}
            {searchQuery ? ` matching “${searchQuery}”` : ""}
          </p>
          <div className="space-y-3">
            {filteredFaqs.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-primary-200 bg-white px-6 py-14 text-center">
                <p className="font-display text-xl font-bold text-ink-950">
                  No FAQs match your search.
                </p>
                <p className="mx-auto mt-2 max-w-sm leading-relaxed text-slate-600">
                  Try a shorter keyword, or ask the shop directly — we are happy
                  to help you find the right part.
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="inline-flex min-h-[3rem] items-center justify-center rounded-2xl bg-primary-600 px-6 py-3 font-semibold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
                  >
                    Clear search
                  </button>
                  <Link
                    href="/contact"
                    className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl border-2 border-primary-600 px-6 py-3 font-semibold text-primary-700 transition hover:bg-primary-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
                  >
                    Contact the shop
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              filteredFaqs.map((faq, index) => {
                const isOpen = openItems.has(index);
                return (
                  <div
                    key={index}
                    className={cn(
                      "overflow-hidden rounded-2xl border bg-white transition-all duration-200",
                      isOpen
                        ? "border-primary-200 shadow-md shadow-primary-900/5"
                        : "border-slate-200/80 shadow-sm hover:border-primary-200",
                    )}
                  >
                    <h2>
                      <button
                        type="button"
                        onClick={() => toggleItem(index)}
                        aria-expanded={isOpen}
                        aria-controls={`faq-panel-${index}`}
                        id={`faq-button-${index}`}
                        className="flex min-h-[4rem] w-full items-center justify-between gap-4 px-6 py-5 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary-500/40"
                      >
                        <span className="font-display text-base font-semibold tracking-tight text-ink-950 md:text-lg">
                          {faq.question}
                        </span>
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-200",
                            isOpen
                              ? "bg-primary-600 text-white"
                              : "bg-primary-50 text-primary-700",
                          )}
                        >
                          <ChevronDown
                            className={cn(
                              "h-5 w-5 transition-transform duration-200",
                              isOpen && "rotate-180",
                            )}
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                    </h2>
                    <div
                      id={`faq-panel-${index}`}
                      role="region"
                      aria-labelledby={`faq-button-${index}`}
                      className={cn(
                        "grid transition-[grid-template-rows] duration-300 ease-out",
                        isOpen ? "[grid-template-rows:1fr]" : "[grid-template-rows:0fr]",
                      )}
                    >
                      <div className="overflow-hidden">
                        <div className="border-t border-dashed border-slate-200 px-6 pb-6 pt-5">
                          <p className="leading-relaxed text-slate-600">
                            {faq.answer}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Still need help */}
          <div className="relative mt-12 overflow-hidden rounded-3xl bg-ink-950 px-6 py-10 text-white sm:px-10">
            <div
              aria-hidden="true"
              className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary-500/25 blur-3xl"
            />
            <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Still need help?
                </h2>
                <p className="mt-2 max-w-md leading-relaxed text-white/70">
                  Not sure which screen or part fits your phone? Check
                  compatibility first, then confirm with the shop before you
                  pay.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/phone-screen-compatibility"
                  className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl bg-accent-400 px-6 py-3 font-bold text-ink-950 transition hover:bg-accent-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/50"
                >
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                  Check compatibility
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Contact us
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
