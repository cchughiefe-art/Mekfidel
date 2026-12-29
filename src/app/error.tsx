"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, RotateCcw } from "lucide-react";
export default function ErrorPage({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center bg-primary-50/40 py-16 md:py-24">
      <div
        role="alert"
        className="container-custom max-w-2xl text-center"
      >
        <div className="rounded-3xl border border-slate-200/80 bg-white px-6 py-12 shadow-sm sm:px-12">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-400/15">
            <AlertTriangle className="h-8 w-8 text-accent-500" aria-hidden="true" />
          </div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-600">
            Something went wrong
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink-950 md:text-4xl">
            This page could not be loaded
          </h1>
          <p className="mx-auto mt-4 max-w-md leading-relaxed text-slate-600">
            Please try again. If it keeps happening, contact the shop.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl bg-primary-600 px-7 py-3 font-semibold text-white shadow-sm transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40 active:bg-primary-800"
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              Try again
            </button>
            <Link
              href="/contact"
              className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-2xl border-2 border-primary-600 px-7 py-3 font-semibold text-primary-700 transition hover:bg-primary-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40"
            >
              Contact us
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
