import Link from "next/link";
import { publicSettings } from "@/lib/supabase/public";
import { displayPhone } from "@/lib/site/contact";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for ordering phone repair tools, screens and spare parts from Mekfidel Communication Ltd.",
};
export default async function TermsPage() {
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
            Terms of Service
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
            Contact the shop for policy enquiries
          </p>
        </div>
      </section>

      <section className="bg-primary-50/40 py-14 md:py-20">
        <div className="container-custom max-w-3xl">
          <article className="rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm md:p-12 [&>h2]:mt-10 [&>h2]:font-display [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:tracking-tight [&>h2]:text-ink-950 first:[&>h2]:mt-0 [&>p]:mt-4 [&>p]:leading-relaxed [&>p]:text-slate-600 [&>ul]:mt-4 [&>ul]:list-disc [&>ul]:space-y-2 [&>ul]:pl-6 [&>ol]:mt-4 [&>ol]:list-decimal [&>ol]:space-y-2 [&>ol]:pl-6 [&_li]:leading-relaxed [&_li]:text-slate-600 [&_li::marker]:font-semibold [&_li::marker]:text-primary-600 [&_strong]:font-semibold [&_strong]:text-ink-900 [&_a]:font-medium [&_a]:text-primary-700 [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary-800">
          <h2>1. Acceptance of Terms</h2>
          <p>
            By accessing or using the Mekfidel Communication Ltd website, you
            agree to be bound by these Terms of Service. If you do not agree
            with any part of these terms, you may not use our services.
          </p>

          <h2>2. Products and Services</h2>
          <p>
            We strive to provide accurate product descriptions, images, and
            pricing. However, we reserve the right to correct any errors and
            update information at any time without prior notice.
          </p>

          <h2>3. Orders and Payments</h2>
          <p>By placing an order, you agree to:</p>
          <ul>
            <li>Provide accurate and complete information</li>
            <li>
              Pay by bank transfer, cash on delivery, or after we confirm your
              order, as agreed with our team before fulfilment
            </li>
            <li>Accept our shipping and delivery terms</li>
          </ul>

          <h2>4. Pricing</h2>
          <p>
            All prices are in Nigerian Naira (NGN) and are subject to change
            without notice. We reserve the right to modify prices at any time.
          </p>

          <h2>5. Shipping and Delivery</h2>
          <p>
            We deliver to {settings.delivery_areas}. Delivery fees are shown
            at checkout where a zone fee is configured; otherwise our team
            confirms the delivery cost with you before fulfilment and before
            you pay. Delivery times are estimates and not guaranteed. We are
            not responsible for delays caused by third-party courier services,
            but we will help you track your parcel.
          </p>

          <h2>6. Returns and Refunds</h2>
          <p>
            You may request a return within {settings.returns_window_days}{" "}
            days of delivery under our{" "}
            <Link href="/return-policy" className="rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
              Return Policy
            </Link>
            . Please review it before making a purchase, and confirm screen
            compatibility with our team before dispatch — fitted or damaged
            screens cannot be returned.
          </p>

          <h2>7. Intellectual Property</h2>
          <p>
            All content on this website, including text, images, logos, and
            designs, is the property of Mekfidel Communication Ltd and is
            protected by applicable intellectual property laws.
          </p>

          <h2>8. Limitation of Liability</h2>
          <p>
            Mekfidel Communication Ltd shall not be liable for any indirect,
            incidental, or consequential damages arising from the use of our
            products or services.
          </p>

          <h2>9. Changes to Terms</h2>
          <p>
            We reserve the right to update these terms at any time. Continued
            use of our services after changes constitutes acceptance of the new
            terms.
          </p>

          <h2>10. Contact</h2>
          <p>
            For questions about these terms, please contact{" "}
            {settings.company_name}
            {settings.email ? <> at {settings.email}</> : null}
            {displayPhone(settings.phone) ? (
              <> or call {displayPhone(settings.phone)}</>
            ) : null}{" "}
            at {settings.address}.
          </p>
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
