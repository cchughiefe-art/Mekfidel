"use client";

import Link from "next/link";
import { Home, PackageSearch, Smartphone } from "lucide-react";

export default function NotFound() {
  return (
    <div className="relative flex min-h-[70vh] items-center overflow-hidden bg-ink-950 py-20 text-white">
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
      <div className="container-custom relative text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/10 bg-white/5">
          <Smartphone className="h-10 w-10 text-primary-300" aria-hidden="true" />
        </div>

        <p className="mb-4 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
          Page not found
        </p>
        <h1 className="font-display text-8xl font-bold tracking-tight md:text-9xl">
          404<span className="text-accent-400">.</span>
        </h1>
        <h2 className="mt-4 font-display text-2xl font-bold tracking-tight md:text-3xl">
          Page Not Found
        </h2>
        <p className="mx-auto mb-10 mt-4 max-w-md leading-relaxed text-white/70">
          Oops! The page you are looking for does not exist or has been moved.
          Let us help you find your way back.
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl bg-accent-400 px-8 py-3.5 font-bold text-ink-950 transition hover:bg-accent-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/50"
          >
            <Home className="h-5 w-5" aria-hidden="true" />
            Go Home
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl border border-white/30 px-8 py-3.5 font-semibold text-white transition hover:border-white/50 hover:bg-white/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          >
            <PackageSearch className="h-5 w-5" aria-hidden="true" />
            Browse Products
          </Link>
        </div>
      </div>
    </div>
  );
}
