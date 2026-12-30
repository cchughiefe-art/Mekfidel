import Link from "next/link";
import { publicSettings } from "@/lib/supabase/public";
import { displayPhone } from "@/lib/site/contact";
import type { Metadata } from "next";
import { POLICY_LAST_UPDATED } from "@/lib/site/seo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Mekfidel Communication Ltd collects, uses and protects your information.",
  alternates: { canonical: "/privacy" },
};

export const revalidate = 300;
export default async function PrivacyPage() {
  const settings = await publicSettings();
  return (
    <div className="min-h-screen">
      <section className="gradient-hero py-20 md:py-32">
        <div className="container-custom text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-6">
            Privacy Policy
          </h1>
          <p className="text-xl text-white max-w-2xl mx-auto">
            Effective and last updated: {POLICY_LAST_UPDATED}
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container-custom max-w-3xl prose prose-lg prose-gray">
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
            {settings.email ? <>{" "}at {settings.email}</> : null}
            {displayPhone(settings.phone) ? (
              <>{" "}or call {displayPhone(settings.phone)}</>
            ) : null}{" "}
            at {settings.address}.
          </p>
          <p>
            <Link href="/contact" className="text-blue-600 underline">
              Contact Mekfidel
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
