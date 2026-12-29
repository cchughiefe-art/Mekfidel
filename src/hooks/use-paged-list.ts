"use client";

import { useMemo, useState } from "react";

/**
 * Client-side pagination for bounded admin CMS lists that are already
 * fetched in full because search/filter/reorder operate over the whole set
 * (FAQs, testimonials, media, uploaded icons). Growing transactional lists
 * (products, orders, customers, blog, compatibility) use server pagination
 * with .range() instead. See docs/AUDIT-REMEDIATION.md MKF-032.
 */
export function usePagedList<T>(items: T[] | undefined, pageSize = 24) {
  const [page, setPage] = useState(1);
  const total = items?.length || 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageItems = useMemo(
    () => (items || []).slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize],
  );
  return {
    page: safePage,
    setPage,
    pageItems,
    pageCount,
    hasNext: safePage < pageCount,
    offset: (safePage - 1) * pageSize,
    total,
  };
}
