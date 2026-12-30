import "server-only";
import { NextResponse } from "next/server";
import {
  createAdminClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { aiActionSchema, type CmsResource } from "./types";
import { prepareActions } from "./server";
import { consumeLimit } from "@/lib/server/api-helpers";

export const MAX_BULK_ACTIONS = 200;

const EDITOR_FORBIDDEN = [
  "products",
  "categories",
  "brands",
  "screen_compatibility",
  "orders",
  "customers",
  "settings",
  "profiles",
];

export async function manualActions(inputs: unknown[]) {
  const auth = await createAdminClient();
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  const input = inputs.map((value) => aiActionSchema.parse(value));
  if (!input.length || input.length > MAX_BULK_ACTIONS)
    throw new Error(
      `Save between 1 and ${MAX_BULK_ACTIONS} records at a time`,
    );
  const { data: profile } = await auth
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (
    profile?.role !== "admin" &&
    input.some((action) => EDITOR_FORBIDDEN.includes(action.resource))
  )
    throw new Error("Forbidden");
  const db = createServiceRoleClient();
  const allowed = await consumeLimit(db, "admin-actions", user.id, 300, 3600);
  if (!allowed)
    throw new Error("Too many changes this hour. Please wait and try again.");
  const actions = await prepareActions(auth, input);
  const { data: request, error } = await db
    .from("ai_change_requests")
    .insert({
      created_by: user.id,
      instruction: `Manual: ${input[0].resource}`,
      summary: `Save ${input.length} ${input[0].resource.replaceAll("_", " ")} change(s)`,
      actions,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) throw new Error("Could not record your change");
  const { error: applyError } = await db.rpc("execute_admin_preview", {
    p_request_id: request.id,
    p_user_id: user.id,
    p_rollback: false,
  });
  if (applyError) {
    console.error("Admin action failed", applyError.code || "unknown");
    throw new Error(applyError.message);
  }
  return { id: request.id };
}

export async function manualAction(
  resource: CmsResource,
  operation: "create" | "update" | "delete",
  changes: Record<string, unknown>,
  targetId?: string,
) {
  const request = await manualActions([
    {
      resource,
      operation,
      changes,
      targetId,
      targetLabel: String(
        changes.name || changes.title || changes.label || resource,
      ).slice(0, 200),
    },
  ]);
  if (operation === "delete") return { success: true };
  const db = createServiceRoleClient();
  const id =
    targetId ||
    (
      await db
        .from("ai_change_requests")
        .select("rollback_actions")
        .eq("id", request.id)
        .single()
    ).data?.rollback_actions?.[0]?.targetId;
  const { data, error } = await db
    .from(resource)
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw new Error("Change saved. Refresh the list to see it.");
  if (resource === "settings" && data && typeof data === "object") {
    // Private settings never ride along in generic CMS responses.
    const publicSettings = { ...(data as Record<string, unknown>) };
    delete publicSettings.bank_transfer_details;
    delete publicSettings.notification_email;
    delete publicSettings.telegram_chat_id;
    return publicSettings;
  }
  return data;
}

/** Messages that are safe/useful to show an admin; everything else is generic. */
const SAFE_ADMIN_MESSAGES = [
  "Unauthorized",
  "Forbidden",
  "Record changed since preview",
  "Record no longer exists",
  "Move the order to the next step or cancel it",
  "Completed orders cannot change status",
  "Confirm the delivery fee before confirming this order",
  "Record full payment before marking this order delivered",
  "Keep at least one administrator",
  "Product has order history",
  "Category still has products or children",
  "Brand still has products",
  "Section still has feature cards",
  "Navigation item still has children",
  "This preview has already been processed",
  "Preview not found",
  "Unsupported field",
  "Unsupported resource",
  "Unsupported operation",
  "supports updates only",
  "Active products must have a price above zero",
  "Too many changes this hour",
  "Save between 1 and",
  "A preview cannot change the same record twice",
  "could not be found. Refresh and try again",
  "Order totals and inventory cannot be edited directly",
];

export function adminError(error: unknown) {
  const message =
    error instanceof Error ? error.message : "Could not save change";
  const status =
    message === "Unauthorized" ? 401 : message === "Forbidden" ? 403 : 400;
  const safe =
    status !== 400 ||
    SAFE_ADMIN_MESSAGES.some((prefix) => message.includes(prefix)) ||
    // Validation messages from validateChanges / zod are admin-facing copy,
    // not database internals; they never contain SQL or constraint names.
    (/^[A-Za-z][A-Za-z0-9_ ]{0,60} (is|must|cannot|needs|appears)/.test(
      message,
    ) &&
      !/constraint|relation|column|syntax|duplicate key/i.test(message));
  if (!safe)
    console.error(
      "Admin request failed",
      error instanceof Error ? error.name : "unknown",
    );
  return NextResponse.json(
    { error: safe ? message : "Could not save change. Please try again." },
    { status },
  );
}
