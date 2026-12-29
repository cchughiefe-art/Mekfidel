import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { publicSettings } from "@/lib/supabase/public";
import { displayPhone } from "@/lib/site/contact";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Return Policy",
  description: "Returns, exchanges and warranty claims for Mekfidel Communication Ltd orders.",
};
export default async function ReturnPolicyPage() {
  const settings = await publicSettings();
  return (
    <div className="min-h-screen bg-white">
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
        <div className="container-custom relative py-16 md:py-20">
          <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
            <span aria-hidden="true" className="h-px w-10 bg-accent-400" />
            Policies
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-bold tracking-tight md:text-6xl">
            Return Policy
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
            Contact the shop for policy enquiries
          </p>
        </div>
      </section>

      <section className="bg-primary-50/40 py-14 md:py-20">
        <div className="container-custom max-w-3xl">
          <article className="rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm md:p-12 [&>h2]:mt-10 [&>h2]:font-display [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:tracking-tight [&>h2]:text-ink-950 first:[&>h2]:mt-0 [&>p]:mt-4 [&>p]:leading-relaxed [&>p]:text-slate-600 [&>ul]:mt-4 [&>ul]:list-disc [&>ul]:space-y-2 [&>ul]:pl-6 [&>ol]:mt-4 [&>ol]:list-decimal [&>ol]:space-y-2 [&>ol]:pl-6 [&_li]:leading-relaxed [&_li]:text-slate-600 [&_li::marker]:font-semibold [&_li::marker]:text-primary-600 [&_strong]:font-semibold [&_strong]:text-ink-900 [&_a]:font-medium [&_a]:text-primary-700 [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary-800">
          <div className="mb-10 flex items-start gap-4 rounded-2xl border border-primary-100 bg-primary-50 px-5 py-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-primary-100">
              <RotateCcw className="h-5 w-5 text-primary-700" aria-hidden="true" />
            </span>
            <p className="!mt-0 leading-relaxed text-slate-700">
              <strong className="font-display text-ink-950">
                {settings.returns_window_days} days
              </strong>{" "}
              from delivery to request a return for most products — items must
              be unused and in their original condition, so confirm screen
              compatibility with us before fitting.
            </p>
          </div>
          <h2>Return Policy Overview</h2>
          <p>
            At Mekfidel Communication Ltd, we strive to ensure your satisfaction
            with every purchase. If you are not completely satisfied, we are
            here to help.
          </p>

          <h2>Return Period</h2>
          <p>
            You have <strong>{settings.returns_window_days} days</strong> from the date of delivery to
            request a return for most products. Items must be unused and in the
            same condition as received.
          </p>

          <h2>Eligibility for Returns</h2>
          <p>To be eligible for a return, items must:</p>
          <ul>
            <li>Be unused and in original condition</li>
            <li>
              Include all original packaging, accessories, and documentation
            </li>
            <li>Have proof of purchase (receipt or order number)</li>
            <li>Not be damaged due to misuse or mishandling</li>
          </ul>

          <h2>Non-Returnable Items</h2>
          <p>The following items cannot be returned:</p>
          <ul>
            <li>Products that have been used or installed</li>
            <li>Products damaged due to customer misuse</li>
            <li>Products without original packaging</li>
            <li>Custom or special orders</li>
            <li>Gift cards</li>
          </ul>

          <h2>Return Process</h2>
          <ol>
            <li>Contact us within {settings.returns_window_days} days of delivery</li>
            <li>Provide your order number and reason for return</li>
            <li>We will provide return instructions</li>
            <li>Ship the item back to us (return shipping may apply)</li>
            <li>Once received, we will inspect and process your refund</li>
          </ol>

          <h2>Refunds</h2>
          <p>
            Approved refunds will be processed within 5-10 business days.
            Refunds will be issued to the original payment method. Shipping
            costs are non-refundable.
          </p>

          <h2>Exchanges</h2>
          <p>
            For defective or incorrect items, we offer exchanges. Contact us
            within {settings.returns_window_days} days of delivery to arrange an exchange.
          </p>

          <h2>Warranty Claims</h2>
          <p>
            Products under warranty will be repaired or replaced according to
            the warranty terms. Please contact us to initiate a warranty claim.
          </p>

          <h2>Contact for Returns</h2>
          <p>To initiate a return, please contact us:</p>
          <ul>
            {settings.email && <li>Email: {settings.email}</li>}
            {displayPhone(settings.phone) && (
              <li>Phone: {displayPhone(settings.phone)}</li>
            )}
            {displayPhone(settings.whatsapp) && (
              <li>WhatsApp: {displayPhone(settings.whatsapp)}</li>
            )}
            <li>Address: {settings.address}</li>
            <li>Opening hours: {settings.business_hours}</li>
          </ul>
          <p>
            <Link href="/contact" className="rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
              Contact Mekfidel
            </Link>
          </p>
          </article>
        </div>
      </section>
    </div>
  );
}
