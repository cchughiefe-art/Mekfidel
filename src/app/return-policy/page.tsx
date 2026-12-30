import Link from "next/link";
import { publicSettings } from "@/lib/supabase/public";
import { displayPhone } from "@/lib/site/contact";
import type { Metadata } from "next";
import { POLICY_LAST_UPDATED } from "@/lib/site/seo";

export const metadata: Metadata = {
  title: "Return Policy",
  description: "Returns, exchanges and warranty claims for Mekfidel Communication Ltd orders.",
  alternates: { canonical: "/return-policy" },
};

export const revalidate = 300;
export default async function ReturnPolicyPage() {
  const settings = await publicSettings();
  return (
    <div className="min-h-screen">
      <section className="gradient-hero py-20 md:py-32">
        <div className="container-custom text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-6">
            Return Policy
          </h1>
          <p className="text-xl text-white max-w-2xl mx-auto">
            Effective and last updated: {POLICY_LAST_UPDATED}
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container-custom max-w-3xl prose prose-lg prose-gray">
          <h2>Return Policy Overview</h2>
          <p>
            At Mekfidel Communication Ltd, we strive to ensure your satisfaction
            with every purchase. If you are not completely satisfied, we are
            here to help.
          </p>

          <h2>Return Period</h2>
          <p>
            You have{" "}<strong>{settings.returns_window_days} days</strong>{" "}from the date of delivery to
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
            <li>Contact us within{" "}{settings.returns_window_days}{" "}days of delivery</li>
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
            within{" "}{settings.returns_window_days}{" "}days of delivery to arrange an exchange.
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
            <Link href="/contact" className="text-blue-600 underline">
              Contact Mekfidel
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
