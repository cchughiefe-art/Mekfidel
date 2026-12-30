import { describe, expect, it } from "vitest";
import {
  breadcrumbLd,
  copyKey,
  dedupeBy,
  faqLd,
  humaniseSlug,
  jsonLdScript,
  parseOpeningHours,
  structuredAddress,
  withBrandSuffix,
} from "@/lib/site/seo";
import { parseSentryDsn } from "@/lib/site/error-reporting";
import { DEFAULT_FAQS } from "@/lib/site/faq-content";

describe("humaniseSlug", () => {
  it("humanises slug-like category values", () => {
    expect(humaniseSlug("screen-repair_tips")).toBe("Screen Repair Tips");
    expect(humaniseSlug("PHONE-CARE")).toBe("Phone Care");
  });
  it("keeps already-human CMS labels and handles empties", () => {
    expect(humaniseSlug("iPhone Screens")).toBe("iPhone Screens");
    expect(humaniseSlug("")).toBe("");
    expect(humaniseSlug(null)).toBe("");
    expect(humaniseSlug(undefined)).toBe("");
  });
});

describe("withBrandSuffix", () => {
  it("appends the brand once", () => {
    expect(withBrandSuffix("How to choose a screen")).toBe(
      "How to choose a screen | Mekfidel",
    );
    expect(withBrandSuffix("Mekfidel screen guide")).toBe(
      "Mekfidel screen guide",
    );
    expect(withBrandSuffix("Guide | Mekfidel")).toBe("Guide | Mekfidel");
    expect(withBrandSuffix("")).toBe("Mekfidel");
  });
});

describe("parseOpeningHours", () => {
  it("parses the shop's CMS format to schema.org format", () => {
    expect(parseOpeningHours("Mon - Sat: 8AM - 6PM")).toEqual([
      "Mo-Sa 08:00-18:00",
    ]);
  });
  it("parses 24-hour, single-day and multi-range values", () => {
    expect(parseOpeningHours("Monday to Friday 9:00-17:30")).toEqual([
      "Mo-Fr 09:00-17:30",
    ]);
    expect(parseOpeningHours("Sun: 12PM - 4PM")).toEqual(["Su 12:00-16:00"]);
    expect(
      parseOpeningHours("Mon - Fri: 8AM - 6PM; Sat: 9AM - 4PM"),
    ).toEqual(["Mo-Fr 08:00-18:00", "Sa 09:00-16:00"]);
  });
  it("returns undefined rather than invalid schema for free text", () => {
    expect(parseOpeningHours("Open every day")).toBeUndefined();
    expect(parseOpeningHours("")).toBeUndefined();
    expect(parseOpeningHours(null)).toBeUndefined();
    expect(parseOpeningHours("Mon - Sat: 25AM - 6PM")).toBeUndefined();
  });
});

describe("structuredAddress", () => {
  it("splits the Alaba address into PostalAddress parts", () => {
    expect(
      structuredAddress(
        "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos",
      ),
    ).toEqual({
      "@type": "PostalAddress",
      streetAddress:
        "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market",
      addressLocality: "Lagos",
      addressRegion: "Lagos State",
      addressCountry: "NG",
    });
  });
  it("falls back safely for empty input", () => {
    const address = structuredAddress("");
    expect(address.addressLocality).toBe("Lagos");
    expect(address.streetAddress).toContain("Alaba");
  });
});

describe("dedupeBy / copyKey", () => {
  it("keeps first occurrence and drops copy duplicates", () => {
    const items = [
      { title: "Wholesale Supply", body: "Bulk" },
      { title: " wholesale  supply ", body: "Bulk" },
      { title: "Delivery", body: "Nationwide" },
    ];
    expect(
      dedupeBy(items, (item) => copyKey(item.title, item.body)),
    ).toHaveLength(2);
  });
  it("keeps items with empty keys", () => {
    expect(dedupeBy([1, 2], () => "")).toEqual([1, 2]);
  });
});

describe("structured data builders", () => {
  it("builds breadcrumbs with positions", () => {
    const ld = breadcrumbLd("https://example.com", [
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
    ]);
    expect(ld.itemListElement[1]).toEqual({
      "@type": "ListItem",
      position: 2,
      name: "Blog",
      item: "https://example.com/blog",
    });
  });
  it("builds FAQPage and escapes script breakouts", () => {
    const ld = faqLd([{ question: "Q?</script>", answer: "A" }]);
    expect(ld["@type"]).toBe("FAQPage");
    expect(jsonLdScript(ld)).not.toContain("</script>");
  });
});

describe("parseSentryDsn", () => {
  it("parses a DSN into an envelope endpoint", () => {
    expect(parseSentryDsn("https://abc123@o1.ingest.sentry.io/42")).toEqual({
      envelopeUrl: "https://o1.ingest.sentry.io/api/42/envelope/",
      publicKey: "abc123",
    });
  });
  it("rejects unset/invalid DSNs", () => {
    expect(parseSentryDsn(undefined)).toBeNull();
    expect(parseSentryDsn("not a url")).toBeNull();
    expect(parseSentryDsn("https://o1.ingest.sentry.io/42")).toBeNull();
  });
});

describe("default FAQ copy", () => {
  it("does not overpromise delivery, bank transfer, or phones", () => {
    const text = DEFAULT_FAQS.map((faq) => faq.answer).join(" ");
    expect(text).not.toMatch(/deliver to all states/i);
    expect(text).not.toMatch(/wholesale supply of phones/i);
    expect(text).toMatch(/confirmed/i);
  });
});
