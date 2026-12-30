import { z } from "zod";
import { manualAction, adminError } from "@/lib/ai-cms/manual";
import { NextRequest, NextResponse } from "next/server";
import {
  createAdminClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import {
  consumeLimit,
  readJsonBody,
  tooManyRequests,
} from "@/lib/server/api-helpers";
import {
  dimensionsWithinCaps,
  imageDimensions,
  sanitiseFileName,
} from "@/lib/server/image-dimensions";

async function requireRole(adminOnly: boolean) {
  const auth = await createAdminClient(adminOnly);
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  const { data: profile } = await auth
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  return { user, role: profile?.role as string | undefined };
}

const EDITOR_FORBIDDEN_BUCKETS = new Set(["logos", "products"]);

const allowedBuckets = new Set([
  "logos",
  "products",
  "banners",
  "gallery",
  "blog",
  "icons",
  "uploads",
]);
const allowedMimeTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
]);
const maxFileSize = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const { user, role } = await requireRole(false);
    if (Number(request.headers.get("content-length") || 0) > 11 * 1024 * 1024)
      return NextResponse.json({ error: "File is too large" }, { status: 413 });
    const formData = await request.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "");
    if (folder && !/^[a-zA-Z0-9_-]{1,64}$/.test(folder))
      return NextResponse.json({ error: "Invalid folder" }, { status: 400 });
    const bucket = (formData.get("bucket") as string) || "uploads";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!allowedBuckets.has(bucket)) {
      return NextResponse.json(
        { error: "Invalid upload destination" },
        { status: 400 },
      );
    }
    if (role !== "admin" && EDITOR_FORBIDDEN_BUCKETS.has(bucket))
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    const db = createServiceRoleClient();
    if (!(await consumeLimit(db, "upload", user.id, 60, 3600)))
      return tooManyRequests(3600, "Too many uploads this hour.");
    if (!allowedMimeTypes.has(file.type) || file.size > maxFileSize) {
      return NextResponse.json(
        { error: "Unsupported file type or file is larger than 10 MB" },
        { status: 400 },
      );
    }

    const supabase = db;

    const extensions: Record<string, string> = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
      "image/svg+xml": "svg",
      "application/pdf": "pdf",
    };
    const fileExt = extensions[file.type];
    const bytes = new Uint8Array(await file.arrayBuffer());
    const prefix = Buffer.from(bytes.slice(0, 20));
    if (
      (file.type === "image/png" &&
        !prefix
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
      (file.type === "image/jpeg" && (bytes[0] !== 255 || bytes[1] !== 216)) ||
      (file.type === "image/webp" &&
        (prefix.toString("ascii", 0, 4) !== "RIFF" ||
          prefix.toString("ascii", 8, 12) !== "WEBP")) ||
      (file.type === "application/pdf" &&
        prefix.toString("ascii", 0, 5) !== "%PDF-")
    )
      return NextResponse.json(
        { error: "File contents do not match its type" },
        { status: 400 },
      );
    if (file.type === "image/svg+xml")
      return NextResponse.json(
        {
          error:
            "Upload SVG icons through the Icons page, or use PNG/WebP for images.",
        },
        { status: 400 },
      );
    if (file.type.startsWith("image/")) {
      const dimensions = imageDimensions(file.type, bytes);
      if (!dimensions || !dimensionsWithinCaps(dimensions))
        return NextResponse.json(
          {
            error:
              "Image dimensions are unsupported or exceed 8000px / 40 megapixels",
          },
          { status: 400 },
        );
    }
    // PDFs are kept for documents/catalogues; they are served from a public
    // bucket with a PDF content type. Do not upload untrusted PDFs.
    const fileName = `${folder ? folder + "/" : ""}${crypto.randomUUID()}.${fileExt}`;

    const { error } = await supabase.storage
      .from(bucket)
      .upload(fileName, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });

    if (error) throw new Error("Upload failed. Please try again.");

    const {
      data: { publicUrl },
    } = supabase.storage.from(bucket).getPublicUrl(fileName);

    const { error: metadataError } = await supabase.from("media").insert({
      name: sanitiseFileName(file.name),
      url: publicUrl,
      type: file.type,
      size: file.size,
      folder: bucket,
    });
    if (metadataError) {
      await supabase.storage.from(bucket).remove([fileName]);
      throw new Error("Could not record the uploaded file. Please retry.");
    }
    return NextResponse.json({ url: publicUrl, path: fileName });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        error:
          error instanceof Error &&
          ["Unauthorized", "Forbidden"].includes(error.message)
            ? error.message
            : error instanceof Error &&
                /^(File|Image|Unsupported|Invalid|Could not record|Upload failed|Too many)/.test(
                  error.message,
                )
              ? error.message
              : "Upload failed",
      },
      {
        status:
          error instanceof Error && error.message === "Unauthorized"
            ? 401
            : error instanceof Error && error.message === "Forbidden"
              ? 403
              : 500,
      },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { user } = await requireRole(true);
    const body = (await readJsonBody(request, 4096)) as {
      bucket?: string;
      path?: string;
    };
    if (
      !body.bucket || !allowedBuckets.has(body.bucket) ||
      typeof body.path !== "string" ||
      !body.path ||
      body.path.length > 300 ||
      body.path
        .split("/")
        .some((part: string) => !part || part === "." || part === "..") ||
      /[\\\u0000-\u001f]/.test(body.path)
    )
      return NextResponse.json({ error: "Invalid file" }, { status: 400 });
    const db = createServiceRoleClient();
    if (!(await consumeLimit(db, "upload-delete", user.id, 60, 3600)))
      return tooManyRequests(3600, "Too many file changes this hour.");
    const {
      data: { publicUrl },
    } = db.storage.from(body.bucket!).getPublicUrl(body.path!);
    const likePattern = `%${publicUrl.replace(/[\\%_]/g, "\\$&")}%`;
    const checks = await Promise.all([
      db.from("products").select("id").contains("images", [publicUrl]).limit(1),
      ...[
        ["categories", "image"],
        ["brands", "logo"],
        ["blog_posts", "image"],
        ["settings", "logo"],
        ["settings", "hero_banner"],
        ["homepage_sections", "image"],
        ["homepage_sections", "background_image"],
        ["homepage_sections", "button_url"],
        ["company_info", "image"],
        ["testimonials", "image"],
        ["testimonials", "avatar"],
        ["navigation_items", "url"],
        ["feature_cards", "url"],
        ["social_links", "url"],
      ].map(([table, column]) =>
        db.from(table).select("id").eq(column, publicUrl).limit(1),
      ),
      // Free-text / rich-content references.
      ...[
        ["blog_posts", "content"],
        ["content_blocks", "content"],
        ["company_info", "content"],
        ["footer_sections", "content"],
        ["products", "description"],
      ].map(([table, column]) =>
        db.from(table).select("id").ilike(column, likePattern).limit(1),
      ),
    ]);
    // JSON references (footer links, homepage metadata, settings socials).
    const [footerRows, sectionRows, settingsRows] = await Promise.all([
      db.from("footer_sections").select("links").limit(200),
      db.from("homepage_sections").select("metadata").limit(200),
      db.from("settings").select("social_media").limit(1),
    ]);
    const jsonReferenced = [footerRows, sectionRows, settingsRows].some(
      (result) =>
        !result.error &&
        JSON.stringify(result.data || []).includes(publicUrl),
    );
    if (
      checks.some((check) => check.error) ||
      footerRows.error ||
      sectionRows.error ||
      settingsRows.error
    )
      throw new Error("Could not check whether this file is in use");
    if (jsonReferenced || checks.some((check) => check.data?.length))
      return NextResponse.json(
        {
          error:
            "This file is used on the website. Replace or detach it before deleting.",
        },
        { status: 409 },
      );
    const { error } = await db.storage.from(body.bucket!).remove([body.path!]);
    if (error) throw new Error("Could not delete file");
    const { error: metadataError } = await db
      .from("media")
      .delete()
      .eq("url", publicUrl);
    if (metadataError)
      throw new Error("File deleted. Its metadata needs a refresh.");
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error &&
          /^(Unauthorized|Forbidden|Invalid file|Could not|This file|File deleted|Too many)/.test(
            error.message,
          )
            ? error.message
            : "Could not delete file",
      },
      {
        status:
          error instanceof Error && error.message === "Unauthorized"
            ? 401
            : error instanceof Error && error.message === "Forbidden"
              ? 403
              : 400,
      },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user } = await requireRole(false);
    const body = z
      .object({
        bucket: z.string(),
        path: z.string().min(1).max(300),
        name: z.string().trim().min(1).max(200),
        alt: z.string().max(500),
      })
      .parse(await readJsonBody(request, 4096));
    body.name = sanitiseFileName(body.name);
    if (
      !body.bucket || !allowedBuckets.has(body.bucket) ||
      body.path
        .split("/")
        .some((part) => !part || part === "." || part === "..") ||
      /[\\\u0000-\u001f]/.test(body.path)
    )
      throw new Error("Invalid file");
    const db = createServiceRoleClient();
    if (!(await consumeLimit(db, "upload-delete", user.id, 60, 3600)))
      return tooManyRequests(3600, "Too many file changes this hour.");
    const { data: file, error: fileError } = await db.storage
      .from(body.bucket)
      .info(body.path);
    if (fileError || !file) throw new Error("File could not be found");
    const {
      data: { publicUrl },
    } = db.storage.from(body.bucket).getPublicUrl(body.path);
    const { data: existing, error } = await db
      .from("media")
      .select("id")
      .eq("url", publicUrl)
      .maybeSingle();
    if (error) throw new Error("File details could not be loaded");
    let id = existing?.id;
    if (!id) {
      const { data, error } = await db
        .from("media")
        .insert({
          name: body.path.split("/").at(-1),
          url: publicUrl,
          folder: body.bucket,
        })
        .select("id")
        .single();
      if (error) throw new Error("Could not record file details");
      id = data.id;
    }
    const result = await manualAction(
      "media",
      "update",
      { name: body.name, alt: body.alt },
      id,
    );
    return NextResponse.json(result);
  } catch (error) {
    return adminError(error);
  }
}
