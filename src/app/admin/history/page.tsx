"use client";
import { notifyContentChange } from "@/lib/utils/content-sync";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { historyStatusLabel } from "../_lib/ai-diff";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import toast from "react-hot-toast";
type Change = {
  id: string;
  summary: string;
  status: string;
  created_at: string;
  provider?: string;
  canUndo: boolean;
  error?: string | null;
};
const PAGE_SIZE = 20;
export default function ChangeHistory() {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-change-history", page],
    queryFn: async () => {
      const response = await fetch(
        `/api/ai-cms?limit=${PAGE_SIZE}&offset=${(page - 1) * PAGE_SIZE}`,
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Could not load history");
      return {
        rows: result.history as Change[],
        total: (result.total as number) ?? result.history.length,
      };
    },
  });
  const rows = data?.rows;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  const undo = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch("/api/ai-cms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "rollback", requestId: id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not undo");
    },
    onSuccess: async () => {
      notifyContentChange();
      await client.invalidateQueries();
      toast.success("Change undone");
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Your change history</h1>
        <p className="mt-2 text-gray-500">
          Manual and AI changes, newest first. Administrators see the whole team&apos;s history. Undo is available when the
          records have not changed since. Order transitions and file uploads use
          their own controls.
        </p>
      </div>
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <div role="alert">
          <p>History could not be loaded.</p>
          <Button onClick={() => refetch()}>Try again</Button>
        </div>
      ) : !rows?.length ? (
        <p>No changes recorded yet.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((change) => (
            <li
              key={change.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-5"
            >
              <div>
                <p className="font-medium">{change.summary}</p>
                <p className="mt-1 text-sm text-gray-500">
                  {new Date(change.created_at).toLocaleString("en-NG", {
                    timeZone: "Africa/Lagos",
                  })}{" "}
                  · {change.provider || "Manual"} ·{" "}
                  <span className={change.status === "failed" ? "font-semibold text-red-600" : undefined}>
                    {historyStatusLabel(change.status)}
                  </span>
                </p>
                {change.error && (
                  <p className="mt-1 text-sm text-red-600">{change.error}</p>
                )}
              </div>
              {change.status === "applied" && change.canUndo && (
                <Button
                  variant="outline"
                  disabled={undo.isPending}
                  onClick={() => {
                    if (
                      confirm(
                        "Undo this change? If another edit conflicts, nothing will be changed.",
                      )
                    )
                      undo.mutate(change.id);
                  }}
                >
                  Undo change
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border bg-white p-4">
          <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-sm text-gray-500">
            Page {page} of {totalPages} ({data?.total} changes)
          </span>
          <Button variant="ghost" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
