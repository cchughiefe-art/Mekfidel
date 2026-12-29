/**
 * Static storefront content shown when the CMS/Supabase is unavailable
 * (paused project, missing env vars, network failure). Deliberately generic
 * and claim-free: no prices, stock, ratings or guarantees are invented.
 */
export const FALLBACK_CATEGORIES = [
  {
    id: "fallback-screens",
    name: "Replacement Screens",
    slug: "",
    description: "LCDs and combos for popular phone models",
    image: null,
  },
  {
    id: "fallback-tools",
    name: "Repair Tools",
    slug: "",
    description: "Tools for technicians and repair shops",
    image: null,
  },
  {
    id: "fallback-batteries",
    name: "Batteries",
    slug: "",
    description: "Replacement phone batteries",
    image: null,
  },
  {
    id: "fallback-parts",
    name: "Spare Parts",
    slug: "",
    description: "Charging ports, flex cables and more",
    image: null,
  },
];

export const FALLBACK_SERVICES = [
  {
    id: "fallback-compatibility",
    title: "Screen Compatibility Guidance",
    description:
      "Tell us your phone brand and model and we will help you identify the correct replacement screen before you pay.",
    icon: "smartphone",
    color: "bg-blue-50 text-blue-600",
    features: [
      "Search by brand, model or screen code",
      "Confirm the fit with our team before dispatch",
      "Advice for technicians and phone owners",
    ],
  },
  {
    id: "fallback-wholesale",
    title: "Wholesale Supply",
    description:
      "Bulk supply of screens, tools and spare parts for repair shops and resellers. Contact us with your list for a quote.",
    icon: "package",
    color: "bg-green-50 text-green-600",
    features: [
      "Retail and wholesale quantities",
      "Quote before you commit",
      "Delivery within Lagos and nationwide",
    ],
  },
  {
    id: "fallback-delivery",
    title: "Nationwide Delivery",
    description:
      "Order from anywhere in Nigeria. We confirm availability, delivery cost and payment with you before fulfilment.",
    icon: "truck",
    color: "bg-purple-50 text-purple-600",
    features: [
      "Bank transfer, cash on delivery, or pay on confirmation",
      "Delivery fee confirmed before you pay",
      "Collection available in Lagos",
    ],
  },
];
