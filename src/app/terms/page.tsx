import Link from "next/link";
import { publicSettings } from "@/lib/supabase/public";
import { displayPhone } from "@/lib/site/contact";
import type { Metadata } from "next";
import { POLICY_LAST_UPDATED } from "@/lib/site/seo";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for ordering phone repair tools, screens and spare parts from Mekfidel Communication Ltd.",
  alternates: { canonical: "/terms" },
};

export const revalidate = 300;
export default async function TermsPage() {
  const settings = await publicSettings();
  return (
    <div className="min-h-screen">
      <section className="gradient-hero py-20 md:py-32">
        <div className="container-custom text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-6">
            Terms of Service
          </h1>
          <p className="text-xl text-white max-w-2xl mx-auto">
            Effective and last updated: {POLICY_LAST_UPDATED}
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container-custom max-w-3xl prose prose-lg prose-gray">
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
              Pay as agreed with our team when we confirm your order (for
              example bank transfer once we share the account details, cash
              on delivery where available, or payment on collection)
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
            We deliver to {settings.delivery_areas}. Delivery fees depend on
            the size and quantity of your order and your location, so our
            team confirms the delivery cost with you before dispatch — no
            delivery payment is taken until you agree to the fee. Delivery times are estimates and not guaranteed. We are
            not responsible for delays caused by third-party courier services,
            but we will help you track your parcel.
          </p>

          <h2>6. Returns and Refunds</h2>
          <p>
            You may request a return within {settings.returns_window_days}{" "}
            days of delivery under our{" "}
            <Link href="/return-policy" className="text-blue-600 underline">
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
