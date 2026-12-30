import { describe, expect, it } from "vitest";
import {
  buildDiffRows,
  formatDiffValue,
  historyStatusLabel,
  previewExpiry,
} from "@/app/admin/_lib/ai-diff";

describe("formatDiffValue", () => {
  it("pretty-prints objects and arrays", () => {
    expect(formatDiffValue({ a: 1 })).toContain('"a": 1');
    expect(formatDiffValue(["x"])).toContain('"x"');
  });
  it("renders empty-ish values plainly", () => {
    expect(formatDiffValue(null)).toBe("Empty");
    expect(formatDiffValue("")).toBe("Empty");
    expect(formatDiffValue(undefined)).toBe("—");
    expect(formatDiffValue(true)).toBe("Yes");
    expect(formatDiffValue(0)).toBe("0");
  });
});

describe("buildDiffRows", () => {
  it("shows before and after for updates", () => {
    const rows = buildDiffRows({
      operation: "update",
      resource: "products",
      targetLabel: "Screen",
      changes: { price: 5000, images: ["a.png"] },
      expected: { price: 4000, images: [] },
    });
    expect(rows[0]).toMatchObject({ field: "price", before: "4000", after: "5000", kind: "changed" });
    expect(rows[1].after).toContain("a.png");
  });
  it("marks creates as added and clears as removed", () => {
    expect(
      buildDiffRows({ operation: "create", resource: "faqs", targetLabel: "FAQ", changes: { question: "Q" }, expected: null })[0],
    ).toMatchObject({ before: "—", kind: "added" });
    expect(
      buildDiffRows({ operation: "update", resource: "faqs", targetLabel: "FAQ", changes: { category: null }, expected: { category: "Delivery" } })[0].kind,
    ).toBe("removed");
  });
  it("snapshots deletes without id/timestamps", () => {
    const rows = buildDiffRows({
      operation: "delete",
      resource: "faqs",
      targetLabel: "FAQ",
      changes: {},
      expected: { id: "1", created_at: "x", question: "Q", answer: null },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ field: "question", before: "Q", after: "Deleted" });
  });
});

describe("previewExpiry", () => {
  it("expires one hour after creation", () => {
    const old = new Date(Date.now() - 61 * 60 * 1000).toISOString();
    const fresh = new Date().toISOString();
    expect(previewExpiry(old).expired).toBe(true);
    expect(previewExpiry(fresh).expired).toBe(false);
    expect(previewExpiry(null)).toEqual({ expiresAt: null, expired: false });
  });
});

describe("historyStatusLabel", () => {
  it("labels failed/discarded clearly", () => {
    expect(historyStatusLabel("failed")).toMatch(/Failed/);
    expect(historyStatusLabel("discarded")).toBe("Discarded");
  });
});
