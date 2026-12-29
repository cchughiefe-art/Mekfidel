import Link from "next/link";
import { publicSettings } from "@/lib/supabase/public";
import { displayPhone } from "@/lib/site/contact";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Mekfidel Communication Ltd collects, uses and protects your information.",
};
export default async function PrivacyPage() {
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
            Privacy Policy
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
            Contact the shop for policy enquiries
          </p>
        </div>
      </section>

      <section className="bg-primary-50/40 py-14 md:py-20">
        <div className="container-custom max-w-3xl">
          <article className="rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm md:p-12 [&>h2]:mt-10 [&>h2]:font-display [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:tracking-tight [&>h2]:text-ink-950 first:[&>h2]:mt-0 [&>p]:mt-4 [&>p]:leading-relaxed [&>p]:text-slate-600 [&>ul]:mt-4 [&>ul]:list-disc [&>ul]:space-y-2 [&>ul]:pl-6 [&>ol]:mt-4 [&>ol]:list-decimal [&>ol]:space-y-2 [&>ol]:pl-6 [&_li]:leading-relaxed [&_li]:text-slate-600 [&_li::marker]:font-semibold [&_li::marker]:text-primary-600 [&_strong]:font-semibold [&_strong]:text-ink-900 [&_a]:font-medium [&_a]:text-primary-700 [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary-800">
          <h2>1. Introduction</h2>
          <p>
            Mekfidel Communication Ltd (&quot;we,&quot; &quot;our,&quot; or
            &quot;us&quot;) is committed to protecting your privacy. This
            Privacy Policy explains how we collect, use, disclose, and safeguard
            your information when you visit our website.
          </p>

          <h2>2. Information We Collect</h2>
          <p>We may collect the following types of information:</p>
          <ul>
            <li>
              <strong>Personal Information:</strong> Name, email address, phone
              number, shipping address, and payment information.
            </li>
            <li>
              <strong>Usage Data:</strong> Information about how you use our
              website, including pages visited, time spent, and browsing
              behavior.
            </li>
            <li>
              <strong>Device Information:</strong> IP address, browser type,
              operating system, and device identifiers.
            </li>
          </ul>

          <h2>3. How We Use Your Information</h2>
          <p>We use the collected information for:</p>
          <ul>
            <li>Processing and fulfilling your orders</li>
            <li>Communicating with you about your orders and inquiries</li>
            <li>Improving our website and services</li>
            <li>Sending marketing communications (with your consent)</li>
            <li>Preventing fraud and ensuring security</li>
          </ul>

          <h2>4. Information Sharing</h2>
          <p>
            We do not sell, trade, or rent your personal information to third
            parties. We may share your information with:
          </p>
          <ul>
            <li>
              Service providers who assist in our business operations (e.g.,
              payment processors, delivery services)
            </li>
            <li>Law enforcement when required by law</li>
          </ul>

          <h2>5. Data Security</h2>
          <p>
            We implement industry-standard security measures to protect your
            personal information. However, no method of transmission over the
            Internet is 100% secure.
          </p>

          <h2>6. Your Rights</h2>
          <p>You have the right to:</p>
          <ul>
            <li>Access your personal data</li>
            <li>Correct inaccurate data</li>
            <li>Delete your data</li>
            <li>Object to processing of your data</li>
            <li>Withdraw consent at any time</li>
          </ul>

          <h2>7. Cookies</h2>
          <p>
            We use cookies to enhance your browsing experience. You can control
            cookie settings through your browser preferences.
          </p>

          <h2>8. Contact Us</h2>
          <p>
            If you have questions about this Privacy Policy, please contact{" "}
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
