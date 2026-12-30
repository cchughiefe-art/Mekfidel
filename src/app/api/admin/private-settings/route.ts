import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { adminError } from "@/lib/ai-cms/manual";
import { readJsonBody } from "@/lib/server/api-helpers";

/**
 * Private business settings contract (administrator only, service role):
 *   GET   -> { id, bank_transfer_details, notification_email, telegram_chat_id }
 *   PATCH -> same shape; body is a partial of those three fields
 *            (string or null each, at least one field).
 * These columns are not readable by anon/authenticated browser clients
 * (column grants in 20261230000000_fix_all_audit.sql) and are no longer
 * accepted through /api/admin/actions or the AI CMS.
 */
const patchSchema = z
  .object({
    bank_transfer_details: z.string().trim().max(2000).nullable().optional(),
    notification_email: z
      .string()
      .trim()
      .email("Enter a valid notification email")
      .max(254)
      .nullable()
      .optional()
      .or(z.literal("")),
    telegram_chat_id: z
      .string()
      .trim()
      .max(64)
      .regex(/^(-?\d+|@[A-Za-z0-9_]{5,})$/, "Enter a valid Telegram chat ID")
      .nullable()
      .optional()
      .or(z.literal("")),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "No changes supplied",
  });

const COLUMNS = "id,bank_transfer_details,notification_email,telegram_chat_id";

async function readPrivateSettings() {
  const db = createServiceRoleClient();
  const { data, error } = await db
    .from("settings")
    .select(COLUMNS)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load private settings");
  return (
    data ?? {
      id: null,
      bank_transfer_details: null,
      notification_email: null,
      telegram_chat_id: null,
    }
  );
}

export async function GET() {
  try {
    await createAdminClient(true);
    return NextResponse.json(await readPrivateSettings(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return adminError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await createAdminClient(true);
    const parsed = patchSchema.safeParse(await readJsonBody(request, 16384));
    if (!parsed.success)
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 },
      );
    const changes: Record<string, string | null> = {};
    for (const [field, value] of Object.entries(parsed.data))
      changes[field] = value === "" ? null : (value ?? null);

    const db = createServiceRoleClient();
    const current = await readPrivateSettings();
    if (current.id) {
      const { error } = await db
        .from("settings")
        .update(changes)
        .eq("id", current.id);
      if (error) throw new Error("Could not save private settings");
    } else {
      const { error } = await db.from("settings").insert(changes);
      if (error) throw new Error("Could not save private settings");
    }
    return NextResponse.json(await readPrivateSettings(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return adminError(error);
  }
}
