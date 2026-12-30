import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardCheck,
  MapPin,
  MessageCircle,
  PackageCheck,
  SearchCheck,
  Truck,
  Users,
} from "lucide-react";

/**
 * Why-us + how-ordering-works. Every statement here is operational and
 * truthful: compatibility is confirmed before payment, delivery is
 * priced per order (size, quantity, location) and nothing is charged
 * for delivery until the customer agrees to the fee. No invented
 * statistics, ratings or guarantees.
 */
const WHY_US = [
  {
    icon: SearchCheck,
    title: "Right part, confirmed first",
    description:
      "Tell us your phone brand and model — we help you identify the correct screen or part before you pay, so you do not fit the wrong one.",
  },
  {
    icon: Users,
    title: "Retail & wholesale",
    description:
      "One screen for your phone or bulk supply for a repair shop: send us your list and we quote before you commit.",
  },
  {
    icon: MapPin,
    title: "A real shop in Alaba",
    description:
      "Visit us at Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos — or order from anywhere in Nigeria.",
  },
  {
    icon: BadgeCheck,
    title: "Checked before dispatch",
    description:
      "Items are checked before they leave the shop. Ask us about the grade and warranty of a specific item before ordering.",
  },
];

const STEPS = [
  {
    icon: SearchCheck,
    step: "01",
    title: "Find your part",
    description:
      "Browse the catalogue, search by model or screen code, or use the compatibility checker.",
  },
  {
    icon: MessageCircle,
    step: "02",
    title: "Confirm with the shop",
    description:
      "Send your order request or message us. We confirm availability, the exact part and the total with you.",
  },
  {
    icon: Truck,
    step: "03",
    title: "Agree the delivery fee",
    description:
      "Delivery depends on the size and quantity of your order and your location. We confirm the fee before dispatch — no delivery payment is taken until you agree to it.",
  },
  {
    icon: PackageCheck,
    step: "04",
    title: "Pay & receive",
    description:
      "Pay by the method agreed on confirmation, collect in store, or receive your delivery.",
  },
];

export function TrustOrdering() {
  return (
    <>
      <section className="section-padding bg-white" aria-labelledby="why-mekfidel">
        <div className="container-custom">
          <div className="mb-12 max-w-3xl">
            <p className="eyebrow mb-3">Why Mekfidel</p>
            <h2 id="why-mekfidel" className="section-title">
              Parts and tools, without the guesswork
            </h2>
            <p className="section-subtitle">
              Replacement screens, spare parts and repair tools for phone
              owners, technicians and resellers — with the fit confirmed
              before money changes hands.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_US.map((item) => (
              <article key={item.title} className="card card-hover p-6">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100">
                  <item.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mb-2 font-bold text-slate-900">{item.title}</h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        className="section-padding bg-slate-50"
        aria-labelledby="how-ordering-works"
      >
        <div className="container-custom">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="eyebrow mb-3">How ordering works</p>
              <h2 id="how-ordering-works" className="section-title">
                Confirmed with you, step by step
              </h2>
              <p className="section-subtitle">
                No surprise charges: availability, delivery and payment are
                all agreed with our team before your order is fulfilled.
              </p>
            </div>
            <Link
              href="/phone-screen-compatibility"
              className="btn-outline shrink-0"
            >
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              Check compatibility
            </Link>
          </div>

          <ol className="relative grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {STEPS.map((item, index) => (
              <li
                key={item.step}
                className="card relative overflow-hidden p-6"
              >
                <span
                  className="pointer-events-none absolute -right-2 -top-4 select-none text-7xl font-bold tracking-tight text-blue-50"
                  aria-hidden="true"
                >
                  {item.step}
                </span>
                <div className="relative">
                  <div className="mb-5 flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-cta">
                      <item.icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    {index < STEPS.length - 1 && (
                      <ArrowRight
                        className="hidden h-5 w-5 text-slate-300 xl:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <h3 className="mb-2 font-bold text-slate-900">
                    <span className="sr-only">Step {index + 1}: </span>
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
