import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { createAiPlan, providerAvailability } from "@/lib/ai-cms/server";
import { adminError } from "@/lib/ai-cms/manual";
import {
  fetchOrderStatuses,
  notifyOrderStatusChange,
} from "@/lib/notifications/outbox";
import { consumeLimit, readJsonBody } from "@/lib/server/api-helpers";

const requestSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("plan"),
    instruction: z.string().trim().min(3).max(2000),
    provider: z.enum(["auto", "groq", "gemini"]).default("auto"),
  }),
  z.object({ operation: z.literal("apply"), requestId: z.string().uuid() }),
  z.object({ operation: z.literal("rollback"), requestId: z.string().uuid() }),
  z.object({ operation: z.literal("discard"), requestId: z.string().uuid() }),
]);

const PREVIEW_TTL_MS = 60 * 60 * 1000;

async function callerRole(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  userId: string,
) {
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();
  return data?.role ?? null;
}

function errorResponse(error: unknown) {
  return adminError(error);
}

/** Strip audit snapshots (expected before-values) from API responses. */
function redactActions(actions: unknown) {
  if (!Array.isArray(actions)) return actions;
  return actions.map((action) => {
    if (!action || typeof action !== "object") return action;
    const rest = { ...(action as Record<string, unknown>) };
    delete rest.expected;
    return rest;
  });
}

export async function GET(request: Request) {
  try {
    const supabase = await createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    const auditClient = createServiceRoleClient();
    const requestId = new URL(request.url).searchParams.get("requestId");
    if (requestId) {
      z.string().uuid().parse(requestId);
      const isAdmin = (await callerRole(supabase, user.id)) === "admin";
      let query = auditClient
        .from("ai_change_requests")
        .select("id,created_at,status,summary,answer,warnings,actions,provider,model")
        .eq("id", requestId);
      if (!isAdmin) query = query.eq("created_by", user.id);
      const { data, error } = await query.single();
      if (error) throw new Error("Preview could not be found");
      return NextResponse.json({
        requestId: data.id,
        created_at: data.created_at,
        status: data.status,
        plan: {
          summary: data.summary,
          answer: data.answer || "",
          warnings: data.warnings || [],
          actions: redactActions(data.actions),
          provider: data.provider,
          model: data.model,
        },
      });
    }
    const params = new URL(request.url).searchParams;
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(params.get("limit") || "20", 10) || 20),
    );
    const offset = Math.max(
      0,
      Number.parseInt(params.get("offset") || "0", 10) || 0,
    );
    // Admins see the whole team's history; editors see only their own.
    const isAdmin = (await callerRole(supabase, user.id)) === "admin";
    let query = auditClient
      .from("ai_change_requests")
      .select(
        "id,created_at,created_by,instruction,summary,status,applied_at,rolled_back_at,error,actions,provider,model",
        { count: "exact" },
      )
      .order("created_at", { ascending: false });
    if (!isAdmin) query = query.eq("created_by", user.id);
    const { data, error, count } = await query.range(
      offset,
      offset + limit - 1,
    );
    if (error) throw new Error("History could not be loaded");
    return NextResponse.json({
      history: data?.map((item) => ({
        ...item,
        actions: redactActions(item.actions),
        canUndo: !item.actions?.some(
          (action: { resource: string }) => action.resource === "orders",
        ),
      })),
      total: count ?? data?.length ?? 0,
      limit,
      offset,
      providers: providerAvailability(),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    const auditClient = createServiceRoleClient();
    const input = requestSchema.parse(await readJsonBody(request, 65536));

    if (input.operation === "plan") {
      await createAdminClient(true);
      const allowed = await consumeLimit(
        auditClient,
        "admin-ai-plan",
        user.id,
        30,
        3600,
      );
      if (!allowed)
        return NextResponse.json(
          {
            error:
              "You have reached the assistant limit for this hour. Manual controls remain available.",
          },
          { status: 429 },
        );
      const plan = await createAiPlan(
        supabase,
        input.instruction,
        input.provider,
      );
      const { data, error } = await auditClient
        .from("ai_change_requests")
        .insert({
          created_by: user.id,
          instruction: input.instruction,
          summary: plan.summary,
          provider: plan.provider,
          model: plan.model,
          answer: plan.answer,
          warnings: plan.warnings,
          actions: plan.actions,
          status: "pending",
        })
        .select("id,created_at")
        .single();
      if (error) throw new Error("Preview could not be saved");
      return NextResponse.json({
        requestId: data.id,
        created_at: data.created_at,
        status: "pending",
        plan: { ...plan, actions: redactActions(plan.actions) },
      });
    }

    const allowed = await consumeLimit(
      auditClient,
      "admin-ai-apply",
      user.id,
      60,
      3600,
    );
    if (!allowed)
      return NextResponse.json(
        { error: "Too many changes this hour. Please wait and try again." },
        { status: 429 },
      );
    const { data: existing, error: fetchError } = await auditClient
      .from("ai_change_requests")
      .select("id,status,created_at,actions,rollback_actions")
      .eq("id", input.requestId)
      .eq("created_by", user.id)
      .single();
    if (fetchError) throw new Error("Preview could not be found");
    if (input.operation === "discard") {
      if (existing.status !== "pending")
        throw new Error("Only a pending preview can be discarded");
      const { data: updated, error: discardError } = await auditClient
        .from("ai_change_requests")
        .update({ status: "discarded" })
        .eq("id", input.requestId)
        .eq("created_by", user.id)
        .eq("status", "pending")
        .select("id");
      if (discardError) throw new Error("Preview could not be discarded");
      if (!updated?.length)
        throw new Error("This preview has already been processed");
      return NextResponse.json({ success: true, status: "discarded" });
    }

    if (
      input.operation === "apply" &&
      existing.status === "pending" &&
      Date.now() - new Date(existing.created_at).getTime() > PREVIEW_TTL_MS
    ) {
      throw new Error(
        "This preview has expired (previews last 1 hour). Generate a fresh preview so it reflects current data.",
      );
    }

    const relevantActions = (
      input.operation === "rollback"
        ? existing.rollback_actions
        : existing.actions
    ) as Array<Record<string, unknown>> | null;
    const orderIds = (relevantActions || [])
      .filter(
        (action) =>
          action.resource === "orders" &&
          typeof action.targetId === "string",
      )
      .map((action) => action.targetId as string);
    const previousStatuses = await fetchOrderStatuses(auditClient, orderIds);

    const { data: result, error: actionError } = await auditClient.rpc(
      "execute_admin_preview",
      {
        p_request_id: input.requestId,
        p_user_id: user.id,
        p_rollback: input.operation === "rollback",
      },
    );
    if (actionError) throw new Error(actionError.message);
    for (const orderId of orderIds)
      await notifyOrderStatusChange(
        auditClient,
        orderId,
        previousStatuses.get(orderId),
      );
    return NextResponse.json({ success: true, result });
  } catch (error) {
    return errorResponse(error);
  }
}
