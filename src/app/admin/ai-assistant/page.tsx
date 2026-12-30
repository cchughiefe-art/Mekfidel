"use client";
import { notifyContentChange } from "@/lib/utils/content-sync";

import { useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  History,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import type { AiPlan } from "@/lib/ai-cms/types";
import {
  buildDiffRows,
  historyStatusLabel,
  previewExpiry,
  type AiActionLike,
} from "../_lib/ai-diff";

type Preview = {
  requestId: string;
  created_at?: string;
  status?: string;
  plan: AiPlan & { provider?: string; model?: string };
};
type HistoryItem = {
  id: string;
  created_at: string;
  instruction: string;
  summary: string;
  status: "pending" | "applying" | "applied" | "failed" | "rolled_back" | "discarded";
  applied_at?: string | null;
  rolled_back_at?: string | null;
  error?: string | null;
  canUndo?: boolean;
  provider?: string;
};

const examples = [
  "Set the stock of product SKU MEK-001 to 12",
  "Change the homepage hero title to “Professional Phone Repair Tools & Screens”",
  "Create and publish a blog post about choosing replacement screens",
  "Add an FAQ explaining nationwide delivery",
];

async function api(body?: Record<string, string>, query = "") {
  const response = await fetch(
    "/api/ai-cms" + query,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
}

export default function AiAssistantPage() {
  const queryClient = useQueryClient();
  const [provider, setProvider] = useState("auto");
  const [providers, setProviders] = useState({ groq: false, gemini: false });
  const [historyError, setHistoryError] = useState("");
  const [instruction, setInstruction] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [discarding, setDiscarding] = useState(false);
  const [undoTarget, setUndoTarget] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);

  const HISTORY_PAGE_SIZE = 20;
  const loadHistory = async (page = historyPage) => {
    try {
      const result = await api(
        undefined,
        `?limit=${HISTORY_PAGE_SIZE}&offset=${(page - 1) * HISTORY_PAGE_SIZE}`,
      );
      setHistory(result.history || []);
      setHistoryTotal(result.total ?? result.history?.length ?? 0);
      setProviders(result.providers || { groq: false, gemini: false });
      setHistoryError("");
    } catch {
      setHistoryError("Could not load recent requests. Refresh to try again.");
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/ai-cms?limit=20&offset=0")
      .then((response) =>
        response.ok
          ? response.json()
          : Promise.reject(new Error("History unavailable")),
      )
      .then((result) => {
        if (active) {
          setHistory(result.history || []);
          setHistoryTotal(result.total ?? result.history?.length ?? 0);
        }
        setProviders(result.providers || { groq: false, gemini: false });
        setHistoryError("");
      })
      .catch(() => {
        if (active)
          setHistoryError(
            "Could not load assistant connection and history. Refresh to try again.",
          );
      });
    return () => {
      active = false;
    };
  }, []);

  const generatePreview = async () => {
    if (instruction.trim().length < 3)
      return toast.error("Describe the change you want");
    setLoading(true);
    setPreview(null);
    try {
      const result = await api({
        operation: "plan",
        provider,
        instruction: instruction.trim(),
      });
      setPreview(result);
      await loadHistory();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not create preview",
      );
    } finally {
      setLoading(false);
    }
  };

  const applyPreview = async () => {
    if (!preview) return;
    setApplying(true);
    try {
      await api({ operation: "apply", requestId: preview.requestId });
      notifyContentChange();
      await queryClient.invalidateQueries();
      toast.success("Changes applied");
      setPreview(null);
      setInstruction("");
      await loadHistory();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not apply changes",
      );
    } finally {
      setApplying(false);
    }
  };

  const discardPreview = async () => {
    if (!preview) return;
    setDiscarding(true);
    try {
      await api({ operation: "discard", requestId: preview.requestId });
      toast.success("Preview discarded");
    } catch {
      // Older deployments may not support discard yet: hide it locally so it
      // stops looking actionable; it can never be applied from here.
      setHiddenIds((prev) => new Set(prev).add(preview.requestId));
      toast("Preview hidden. It will not be applied.", { icon: "ℹ️" });
    } finally {
      setDiscarding(false);
      setPreview(null);
      await loadHistory();
    }
  };

  const rollback = async (requestId: string) => {
    setUndoing(true);
    try {
      await api({ operation: "rollback", requestId });
      notifyContentChange();
      await queryClient.invalidateQueries();
      toast.success("Change rolled back");
      setUndoTarget(null);
      await loadHistory();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not roll back change",
      );
    } finally {
      setUndoing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-violet-100 text-violet-700">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Your AI assistant
            </h1>
            <p className="text-gray-500 mt-1">
              Describe a change, inspect the preview, then approve it.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-green-200 bg-green-50 p-4 flex gap-3">
        <ShieldCheck className="w-5 h-5 text-green-700 shrink-0 mt-0.5" />
        <p className="text-sm text-green-900">
          Ask in everyday language to manage products, website content, order
          progress and customer details. Review each change before applying it.
          Existing team roles and media details can also be updated. Upload new
          files from Images & files. Completed order transitions cannot be
          undone. Your manual controls are always available.
        </p>
      </div>

      <section className="bg-white border border-gray-100 shadow-sm rounded-2xl p-5 md:p-6 space-y-4">
        <Select
          label="AI provider"
          value={provider}
          onChange={(event) => setProvider(event.target.value)}
          options={[
            { value: "auto", label: "Automatic — Groq, then Gemini" },
            {
              value: "groq",
              label:
                "Groq" + (providers.groq ? " — connected" : " — not connected"),
            },
            {
              value: "gemini",
              label:
                "Gemini" +
                (providers.gemini ? " — connected" : " — not connected"),
            },
          ]}
        />
        <p className="text-xs text-gray-500">
          Uses direct provider APIs. Free-tier quotas apply; automatic mode
          tries the other connected provider when one is unavailable. API keys
          stay on the server. Business context is sent to the selected provider
          to create a preview.
        </p>
        {!providers.groq && !providers.gemini && (
          <p
            role="status"
            className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
          >
            Connect Groq or Gemini in the deployment’s server environment
            settings to enable AI. You can keep using every manual page.
          </p>
        )}
        <Textarea
          label="What should change?"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          placeholder="Example: Change the homepage hero title to Professional Phone Repair Tools & Screens"
          rows={5}
          maxLength={2000}
        />
        <div className="flex flex-wrap gap-2">
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setInstruction(example)}
              className="text-left text-xs px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 transition-colors"
            >
              {example}
            </button>
          ))}
        </div>
        <Button onClick={generatePreview} loading={loading} disabled={applying}>
          <Bot className="w-4 h-4 mr-2" /> Generate safe preview
        </Button>
      </section>

      {preview && (
        <section className="bg-white border-2 border-violet-200 shadow-sm rounded-2xl p-5 md:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">
                Preview — not applied
              </p>
              <h2 className="text-lg font-bold text-gray-900 mt-1">
                {preview.plan.summary}
              </h2>
              <p className="text-xs text-gray-500">
                {preview.plan.provider} · {preview.plan.model}
              </p>
              {(() => {
                const { expiresAt, expired } = previewExpiry(preview.created_at);
                if (!expiresAt) return null;
                return (
                  <p
                    role={expired ? "alert" : undefined}
                    className={`mt-1 text-xs font-medium ${expired ? "text-red-600" : "text-gray-500"}`}
                  >
                    {expired
                      ? "This preview has expired — generate a fresh one so it reflects current data."
                      : `Preview expires at ${expiresAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (1 hour after it was created).`}
                  </p>
                );
              })()}
              {preview.plan.answer && (
                <p className="text-gray-600 mt-2 whitespace-pre-wrap">
                  {preview.plan.answer}
                </p>
              )}
            </div>
            <Badge variant="warning">Awaiting approval</Badge>
          </div>

          {preview.plan.warnings.length > 0 && (
            <div className="rounded-xl bg-amber-50 p-4 space-y-2">
              {preview.plan.warnings.map((warning) => (
                <p key={warning} className="text-sm text-amber-900 flex gap-2">
                  <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  {warning}
                </p>
              ))}
            </div>
          )}

          {preview.plan.actions.length > 0 ? (
            <div className="space-y-3">
              {preview.plan.actions.map((action, index) => (
                <div
                  key={`${action.operation}-${action.resource}-${index}`}
                  className="rounded-xl border border-gray-200 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge
                      variant={
                        action.operation === "delete" ? "danger" : "info"
                      }
                    >
                      {action.operation} {action.resource.replaceAll("_", " ")}
                    </Badge>
                    <span className="font-semibold text-gray-900">
                      {action.targetLabel}
                    </span>
                  </div>
                  {action.operation === "delete" && (
                    <p className="mb-2 text-sm text-red-700">
                      This record will be deleted. Snapshot of what will be
                      removed:
                    </p>
                  )}
                  <div className="overflow-x-auto" tabIndex={0} aria-label={`Changes to ${action.targetLabel}`}>
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="text-left text-xs text-gray-500">
                        <th scope="col" className="py-1 pr-3 font-medium">Field</th>
                        <th scope="col" className="py-1 pr-3 font-medium">Before</th>
                        <th scope="col" className="py-1 font-medium">After</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {buildDiffRows(action as AiActionLike).map((row) => (
                        <tr key={row.field}>
                          <th scope="row" className="py-2 pr-3 align-top font-medium text-gray-700">
                            {row.field.replaceAll("_", " ")}
                          </th>
                          <td className="py-2 pr-3 align-top text-gray-500">
                            <span className="whitespace-pre-wrap break-words">{row.before}</span>
                          </td>
                          <td className="py-2 align-top font-medium text-gray-900">
                            <span aria-hidden="true" className="mr-1 text-gray-400">→</span>
                            <span className="whitespace-pre-wrap break-words">{row.after}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  onClick={applyPreview}
                  loading={applying}
                  disabled={previewExpiry(preview.created_at).expired}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" /> Approve and apply
                </Button>
                <Button
                  variant="ghost"
                  onClick={discardPreview}
                  loading={discarding}
                  disabled={applying}
                >
                  Discard preview
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">
                No changes are proposed. Nothing can be applied.
              </p>
              <Button variant="ghost" onClick={discardPreview} loading={discarding}>
                Discard preview
              </Button>
            </div>
          )}
        </section>
      )}

      <section className="bg-white border border-gray-100 shadow-sm rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center gap-2">
          <History className="w-5 h-5 text-gray-500" />
          <h2 className="font-bold text-gray-900">Recent changes & requests</h2>
        </div>
        <div className="divide-y divide-gray-100">
          {historyError && (
            <p role="alert" className="p-5 text-sm text-red-600">
              {historyError}
            </p>
          )}
          {history.length === 0 ? (
            <p className="p-5 text-sm text-gray-500">No AI requests yet.</p>
          ) : (
            history.filter((item) => !hiddenIds.has(item.id)).map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 truncate">
                    {item.instruction}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(item.created_at).toLocaleString()} ·{" "}
                    <span className={item.status === "failed" ? "font-semibold text-red-600" : undefined}>
                      {historyStatusLabel(item.status)}
                    </span>
                    {item.status === "pending" && previewExpiry(item.created_at).expired
                      ? " · expired"
                      : ""}
                  </p>
                  {item.error && (
                    <p className="text-xs text-red-600 mt-1">{item.error}</p>
                  )}
                </div>
                {item.status === "pending" && !previewExpiry(item.created_at).expired && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        const response = await fetch(
                          "/api/ai-cms?requestId=" + item.id,
                        );
                        const data = await response.json();
                        if (!response.ok) throw new Error(data.error);
                        setPreview(data);
                        setInstruction(item.instruction);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not reopen preview",
                        );
                      }
                    }}
                  >
                    Review preview
                  </Button>
                )}
                {item.status === "applied" && item.canUndo && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setUndoTarget(item.id)}
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Rollback
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
        {historyTotal > HISTORY_PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-gray-100 p-4">
            <Button
              size="sm"
              variant="ghost"
              disabled={historyPage <= 1}
              onClick={() => {
                const page = historyPage - 1;
                setHistoryPage(page);
                void loadHistory(page);
              }}
            >
              Previous
            </Button>
            <span className="text-sm text-gray-500">
              Page {historyPage} of {Math.ceil(historyTotal / HISTORY_PAGE_SIZE)} ({historyTotal} requests)
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={historyPage >= Math.ceil(historyTotal / HISTORY_PAGE_SIZE)}
              onClick={() => {
                const page = historyPage + 1;
                setHistoryPage(page);
                void loadHistory(page);
              }}
            >
              Next
            </Button>
          </div>
        )}
      </section>
      <Modal
        isOpen={!!undoTarget}
        onClose={() => {
          if (!undoing) setUndoTarget(null);
        }}
        title="Undo this change?"
      >
        <p className="mb-4">
          Restore the records changed by this request. Undo stops if another
          change would be overwritten.
        </p>
        <Button
          disabled={undoing}
          onClick={() => undoTarget && rollback(undoTarget)}
        >
          Confirm undo
        </Button>
      </Modal>
    </div>
  );
}
