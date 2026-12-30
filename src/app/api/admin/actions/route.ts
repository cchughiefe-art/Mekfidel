import { NextResponse } from "next/server";
import { aiActionSchema } from "@/lib/ai-cms/types";
import {
  manualAction,
  manualActions,
  adminError,
  MAX_BULK_ACTIONS,
} from "@/lib/ai-cms/manual";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  fetchOrderStatuses,
  notifyOrderStatusChange,
} from "@/lib/notifications/outbox";
import { readJsonBody } from "@/lib/server/api-helpers";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request, 1024 * 1024);
    const inputs = Array.isArray(body) ? body : [body];
    if (inputs.length > MAX_BULK_ACTIONS)
      return NextResponse.json(
        {
          error: `Save between 1 and ${MAX_BULK_ACTIONS} records at a time`,
        },
        { status: 400 },
      );
    const actions = inputs.map((value) => aiActionSchema.parse(value));
    const orderIds = actions
      .filter(
        (action) =>
          action.resource === "orders" &&
          action.operation === "update" &&
          action.targetId &&
          "status" in action.changes,
      )
      .map((action) => action.targetId!);
    const db = createServiceRoleClient();
    const previousStatuses = await fetchOrderStatuses(db, orderIds);

    const result = Array.isArray(body)
      ? await manualActions(body)
      : await manualAction(
          actions[0].resource,
          actions[0].operation,
          actions[0].changes,
          actions[0].targetId,
        );

    // Notify only on an actual status change.
    for (const orderId of orderIds)
      await notifyOrderStatusChange(db, orderId, previousStatuses.get(orderId));
    return NextResponse.json(result);
  } catch (error) {
    return adminError(error);
  }
}
