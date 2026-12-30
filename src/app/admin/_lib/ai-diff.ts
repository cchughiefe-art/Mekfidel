export type AiActionLike = {
  operation: "create" | "update" | "delete";
  resource: string;
  targetLabel: string;
  changes?: Record<string, unknown> | null;
  expected?: Record<string, unknown> | null;
};

export type DiffRow = {
  field: string;
  before: string;
  after: string;
  kind: "added" | "changed" | "removed" | "snapshot";
};

/** Human-readable rendering of any JSON-ish value for before→after diffs. */
export function formatDiffValue(value: unknown): string {
  if (value === undefined) return "—";
  if (value === null) return "Empty";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value === "" ? "Empty" : value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

const SNAPSHOT_SKIP = new Set(["id", "created_at", "updated_at"]);

/**
 * Build before→after rows for one AI/manual action.
 * - create: every change is "added" (before = —)
 * - update: changed fields only, before from `expected` snapshot
 * - delete: snapshot of the record that will be removed
 */
export function buildDiffRows(action: AiActionLike): DiffRow[] {
  const changes = action.changes ?? {};
  const expected = action.expected ?? null;
  if (action.operation === "delete") {
    const source = expected ?? changes;
    return Object.entries(source)
      .filter(([field, value]) => !SNAPSHOT_SKIP.has(field) && value !== null && value !== "")
      .map(([field, value]) => ({
        field,
        before: formatDiffValue(value),
        after: "Deleted",
        kind: "snapshot" as const,
      }));
  }
  return Object.entries(changes).map(([field, value]) => {
    const before = expected ? expected[field] : undefined;
    const kind: DiffRow["kind"] =
      action.operation === "create" || before === undefined
        ? "added"
        : value === null || value === ""
          ? "removed"
          : "changed";
    return {
      field,
      before: action.operation === "create" ? "—" : formatDiffValue(before),
      after: formatDiffValue(value),
      kind,
    };
  });
}

export const PREVIEW_TTL_MS = 60 * 60 * 1000;

export function previewExpiry(createdAt: string | null | undefined): {
  expiresAt: Date | null;
  expired: boolean;
} {
  if (!createdAt) return { expiresAt: null, expired: false };
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return { expiresAt: null, expired: false };
  const expiresAt = new Date(created + PREVIEW_TTL_MS);
  return { expiresAt, expired: Date.now() > expiresAt.getTime() };
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending — awaiting approval",
  applying: "Applying…",
  applied: "Applied",
  failed: "Failed — nothing was changed",
  rolled_back: "Rolled back",
  discarded: "Discarded",
};

export function historyStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replaceAll("_", " ");
}
