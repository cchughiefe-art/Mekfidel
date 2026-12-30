"use client";
import { saveAdminRecord } from "@/lib/utils/admin-actions";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { MfaSettings } from "../_lib/mfa-settings";
import { TypedConfirmModal } from "../_lib/typed-confirm";

import Link from "next/link";
import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { uploadFile } from "@/lib/utils/supabase-storage";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Upload } from "lucide-react";
import toast from "react-hot-toast";

const PRIVATE_FIELDS = [
  "bank_transfer_details",
  "notification_email",
  "telegram_chat_id",
] as const;
type PrivateField = (typeof PRIVATE_FIELDS)[number];
type PrivateSettings = Record<PrivateField, string>;

const EMPTY_SOCIAL = {
  facebook: "",
  instagram: "",
  twitter: "",
  linkedin: "",
  youtube: "",
  tiktok: "",
};

type FormState = {
  company_name: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  business_hours: string;
  about_text: string;
  footer_text: string;
  google_maps_embed: string;
  delivery_zones_text: string;
  returns_window_days: string;
  delivery_areas: string;
  bank_transfer_details: string;
  notification_email: string;
  telegram_chat_id: string;
  social_media: typeof EMPTY_SOCIAL;
};

const EMPTY_FORM: FormState = {
  company_name: "",
  phone: "",
  whatsapp: "",
  email: "",
  address: "",
  business_hours: "",
  about_text: "",
  footer_text: "",
  google_maps_embed: "",
  delivery_zones_text: "",
  returns_window_days: "7",
  delivery_areas: "",
  bank_transfer_details: "",
  notification_email: "",
  telegram_chat_id: "",
  social_media: { ...EMPTY_SOCIAL },
};

function unwrapPrivate(payload: unknown): Partial<PrivateSettings> {
  if (!payload || typeof payload !== "object") return {};
  const record = payload as Record<string, unknown>;
  const inner =
    (record.settings as Record<string, unknown>) ||
    (record.data as Record<string, unknown>) ||
    record;
  const out: Partial<PrivateSettings> = {};
  for (const field of PRIVATE_FIELDS) {
    if (typeof inner[field] === "string") out[field] = inner[field] as string;
    else if (inner[field] == null && field in inner) out[field] = "";
  }
  return out;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return /^[+0-9][0-9\s\-()]*$/.test(value.trim()) && digits.length >= 7 && digits.length <= 15;
}

function validate(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.company_name.trim()) errors.company_name = "Company name is required";
  if (form.email.trim() && !EMAIL_RE.test(form.email.trim()))
    errors.email = "Enter a valid email address";
  if (form.phone.trim() && !validPhone(form.phone))
    errors.phone = "Enter a valid phone number, e.g. +234 801 234 5678";
  if (form.whatsapp.trim() && !validPhone(form.whatsapp))
    errors.whatsapp = "Enter a valid WhatsApp number with country code, e.g. +2348012345678";
  if (form.notification_email.trim() && !EMAIL_RE.test(form.notification_email.trim()))
    errors.notification_email = "Enter a valid email address for order alerts";
  if (
    form.telegram_chat_id.trim() &&
    !/^-?\d+$/.test(form.telegram_chat_id.trim()) &&
    !/^@[A-Za-z0-9_]{5,}$/.test(form.telegram_chat_id.trim())
  )
    errors.telegram_chat_id = "Enter the numeric Telegram chat ID (e.g. 123456789) or @channelname";
  const returns = Number(form.returns_window_days);
  if (!Number.isInteger(returns) || returns < 1 || returns > 90)
    errors.returns_window_days = "Returns window must be a whole number of days, 1–90";
  if (form.delivery_zones_text.trim()) {
    try {
      const zones = JSON.parse(form.delivery_zones_text);
      if (!Array.isArray(zones)) throw new Error("not array");
      for (const zone of zones) {
        if (!zone || typeof zone.name !== "string" || !Array.isArray(zone.states) || typeof zone.fee !== "number" || zone.fee < 0)
          throw new Error("bad zone");
      }
    } catch {
      errors.delivery_zones_text =
        'Delivery zones must be valid JSON, e.g. [{"name":"Lagos","states":["Lagos"],"fee":2500},{"name":"Nationwide","states":["*"],"fee":6000}]';
    }
  }
  for (const [platform, url] of Object.entries(form.social_media)) {
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) {
      errors.social_media = `${platform} link must start with https://`;
      break;
    }
  }
  return errors;
}

export default function AdminSettingsPage() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  const {
    data: settings,
    isLoading,
    error: settingsError,
    refetch,
  } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("settings")
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
  });

  // Private fields (bank details, notification destinations) live behind the
  // admin-only endpoint; fall back to the settings row until it exists.
  const {
    data: privateData,
    error: privateError,
    refetch: refetchPrivate,
  } = useQuery({
    queryKey: ["admin-private-settings"],
    queryFn: async (): Promise<{ values: Partial<PrivateSettings>; fallback: boolean }> => {
      const response = await fetch("/api/admin/private-settings");
      if (response.status === 404) return { values: {}, fallback: true };
      const payload = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(payload.error || "Private settings could not be loaded");
      return { values: unwrapPrivate(payload), fallback: false };
    },
    retry: false,
  });

  const [formData, setFormData] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [confirmSensitive, setConfirmSensitive] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [forceSave, setForceSave] = useState(false);
  const [snapshot, setSnapshot] = useState<FormState | null>(null);
  const loadedUpdatedAtRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  const privateFallback = privateData?.fallback ?? false;
  const loadError = settingsError
    ? "The settings record could not be read."
    : privateError
      ? privateError instanceof Error
        ? privateError.message
        : "Private settings could not be loaded."
      : "";

  useEffect(() => {
    if (!settings || !privateData || initializedRef.current) return;
    initializedRef.current = true;
    loadedUpdatedAtRef.current = settings.updated_at ?? null;
    const initial: FormState = {
      company_name: settings.company_name || "",
      phone: settings.phone || "",
      whatsapp: settings.whatsapp || "",
      email: settings.email || "",
      address: settings.address || "",
      business_hours: settings.business_hours || "",
      about_text: settings.about_text || "",
      footer_text: settings.footer_text || "",
      google_maps_embed: settings.google_maps_embed || "",
      delivery_zones_text: settings.delivery_zones
        ? JSON.stringify(settings.delivery_zones, null, 2)
        : "",
      returns_window_days: String(settings.returns_window_days ?? 7),
      delivery_areas: settings.delivery_areas || "",
      bank_transfer_details:
        privateData.values.bank_transfer_details ??
        settings.bank_transfer_details ??
        "",
      notification_email:
        privateData.values.notification_email ??
        settings.notification_email ??
        "",
      telegram_chat_id:
        privateData.values.telegram_chat_id ??
        settings.telegram_chat_id ??
        "",
      social_media: { ...EMPTY_SOCIAL, ...(settings.social_media || {}) },
    };
    setSnapshot(initial);
    setFormData(initial);
  }, [settings, privateData]);

  const dirtyFields = useMemo(() => {
    if (!snapshot) return [];
    const dirty = (Object.keys(formData) as (keyof FormState)[]).filter(
      (key) => JSON.stringify(formData[key]) !== JSON.stringify(snapshot[key]),
    );
    return logoFile ? [...dirty, "logo" as keyof FormState] : dirty;
  }, [formData, logoFile, snapshot]);

  const mutation = useMutation({
    mutationFn: async () => {
      const snapshotAtSave = snapshot ?? EMPTY_FORM;
      const dirty = new Set<string>(dirtyFields);

      // Stale-tab protection: refuse to overwrite a newer settings row.
      if (!forceSave && settings?.id) {
        const { data: latest } = await supabase
          .from("settings")
          .select("updated_at")
          .eq("id", settings.id)
          .maybeSingle();
        if (
          latest?.updated_at &&
          loadedUpdatedAtRef.current &&
          latest.updated_at !== loadedUpdatedAtRef.current
        ) {
          setConflict(true);
          throw new Error(
            "Settings changed elsewhere since this page loaded. Review the warning above before saving.",
          );
        }
      }

      // Public settings: only dirty fields.
      const publicChanges: Record<string, unknown> = {};
      for (const key of dirty) {
        if ((PRIVATE_FIELDS as readonly string[]).includes(key)) continue;
        if (key === "delivery_zones_text") {
          publicChanges.delivery_zones = formData.delivery_zones_text.trim()
            ? JSON.parse(formData.delivery_zones_text)
            : [];
        } else if (key === "returns_window_days") {
          publicChanges.returns_window_days = Number(formData.returns_window_days);
        } else if (key === "logo") {
          // handled below
        } else {
          publicChanges[key] = formData[key as keyof FormState];
        }
      }
      if (logoFile) {
        const result = await uploadFile("logos", logoFile);
        if (!result) throw new Error("Logo upload failed; nothing was saved");
        publicChanges.logo = result.url;
      }
      if (Object.keys(publicChanges).length > 0) {
        await saveAdminRecord("settings", publicChanges, settings?.id);
      }

      // Private fields: separate admin-only endpoint, dirty fields only.
      const privateChanges: Partial<PrivateSettings> = {};
      for (const field of PRIVATE_FIELDS) {
        if (dirty.has(field)) privateChanges[field] = formData[field].trim();
      }
      if (Object.keys(privateChanges).length > 0) {
        if (privateFallback) {
          await saveAdminRecord("settings", privateChanges, settings?.id);
        } else {
          const response = await fetch("/api/admin/private-settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(privateChanges),
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok)
            throw new Error(payload.error || "Private settings could not be saved");
        }
      }
      void snapshotAtSave;
    },
    onSuccess: async () => {
      setSnapshot(formData);
      setForceSave(false);
      setConflict(false);
      await queryClient.invalidateQueries();
      const refreshed = await refetch();
      loadedUpdatedAtRef.current = refreshed.data?.updated_at ?? null;
      await refetchPrivate();
      setLogoFile(null);
      toast.success("Settings saved");
    },
    onError: (error) => toast.error(error.message),
  });

  const requestSave = () => {
    if (loadError) {
      toast.error("Settings did not load fully. Retry before saving.");
      return;
    }
    const validation = validate(formData);
    setErrors(validation);
    const firstError = Object.values(validation)[0];
    if (firstError) {
      toast.error(firstError);
      return;
    }
    if (dirtyFields.length === 0) {
      toast("No changes to save");
      return;
    }
    const sensitiveDirty = PRIVATE_FIELDS.some((field) =>
      dirtyFields.includes(field),
    );
    if (sensitiveDirty) setConfirmSensitive(true);
    else mutation.mutate();
  };

  const updateSocial = (key: string, value: string) => {
    setFormData({
      ...formData,
      social_media: { ...formData.social_media, [key]: value },
    });
  };

  if (isLoading) return <Spinner size="lg" />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 mt-1">Manage website settings</p>
      </div>

      {loadError && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p className="font-semibold">Settings could not be loaded, so saving is disabled.</p>
          <p className="mt-1">{loadError}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => { void refetch(); void refetchPrivate(); }}>
            Try again
          </Button>
        </div>
      )}
      {conflict && (
        <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-semibold">These settings changed in another tab or by someone else since you opened this page.</p>
          <p className="mt-1">Reload the latest values to avoid overwriting them, or save anyway if you are sure your version should win.</p>
          <div className="mt-3 flex gap-3">
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>Reload latest</Button>
            <Button variant="ghost" size="sm" onClick={() => { setConflict(false); setForceSave(true); toast("Press Save again to overwrite."); }}>Save anyway</Button>
          </div>
        </div>
      )}
      {privateFallback && !loadError && (
        <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
          Bank and notification fields are loading from the settings record (private-settings endpoint not available yet).
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          requestSave();
        }}
        className="space-y-8"
      >
        {/* Company Info */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
          <h2 className="text-lg font-bold">Company Information</h2>
          <div className="grid sm:grid-cols-2 gap-6">
            <Input
              label="Company Name"
              error={errors.company_name}
              value={formData.company_name}
              onChange={(e) =>
                setFormData({ ...formData, company_name: e.target.value })
              }
            />
            <div>
              <span className="block text-sm font-medium text-gray-700 mb-2">
                Logo
              </span>

              {settings?.logo && (
                <OptimizedImage
                  src={settings.logo}
                  alt="Company Logo"
                  className="h-20 w-auto mb-4 rounded-lg border"
                />
              )}

              <label className="flex items-center gap-3 px-4 py-3 border border-gray-300 rounded-xl cursor-pointer hover:bg-gray-50">
                <Upload className="w-5 h-5 text-gray-400" />
                <span className="text-sm text-gray-500">
                  {logoFile
                    ? logoFile.name
                    : settings?.logo
                      ? "Replace logo"
                      : "Upload logo"}
                </span>

                <input
                  aria-label="Upload logo"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            <Input
              label="Phone"
              error={errors.phone}
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
            />
            <Input
              label="WhatsApp Number"
              error={errors.whatsapp}
              value={formData.whatsapp}
              onChange={(e) =>
                setFormData({ ...formData, whatsapp: e.target.value })
              }
            />
          </div>
          <Input
            label="Email"
              error={errors.email}
            type="email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
          />
          <Textarea
            label="Address"
            value={formData.address}
            onChange={(e) =>
              setFormData({ ...formData, address: e.target.value })
            }
            rows={2}
          />
          <Input
            label="Business Hours"
            value={formData.business_hours}
            onChange={(e) =>
              setFormData({ ...formData, business_hours: e.target.value })
            }
          />
        </div>

        {/* Homepage */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
          <h2 className="text-lg font-bold">Homepage Content</h2>
          <p className="text-sm text-gray-600">
            Manage the headline, images, sections and buttons in{" "}
            <Link href="/admin/homepage" className="text-blue-600 underline">
              Homepage controls
            </Link>
            .
          </p>
          <Textarea
            label="About Text"
            value={formData.about_text}
            onChange={(e) =>
              setFormData({ ...formData, about_text: e.target.value })
            }
            rows={4}
          />
          <Textarea
            label="Footer Text"
            value={formData.footer_text}
            onChange={(e) =>
              setFormData({ ...formData, footer_text: e.target.value })
            }
            rows={2}
          />
        </div>

        {/* Social Media */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
          <h2 className="text-lg font-bold">Social Media</h2>
          <div className="grid sm:grid-cols-2 gap-6">
            {[
              "facebook",
              "instagram",
              "twitter",
              "linkedin",
              "youtube",
              "tiktok",
            ].map((platform) => (
              <Input
                key={platform}
                label={platform.charAt(0).toUpperCase() + platform.slice(1)}
                value={
                  formData.social_media[
                    platform as keyof typeof formData.social_media
                  ] || ""
                }
                onChange={(e) => updateSocial(platform, e.target.value)}
                placeholder={`https://${platform}.com/...`}
              />
            ))}
          </div>
        </div>

        {/* Delivery & Payment */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
          <h2 className="text-lg font-bold">Delivery &amp; Payment</h2>
          <p className="text-sm text-gray-500">
            Delivery fees are charged at checkout by the customer&apos;s state.
            Use &quot;*&quot; as a state for the nationwide fallback. Leave empty
            to confirm every delivery fee manually before fulfilment. Example:{" "}
            <code>
              [{`{"name":"Lagos","states":["Lagos"],"fee":2500}`},
              {`{"name":"Nationwide","states":["*"],"fee":6000}`}]
            </code>
          </p>
          <Textarea
            label="Delivery zones (JSON)"
            error={errors.delivery_zones_text}
            value={formData.delivery_zones_text}
            onChange={(e) =>
              setFormData({ ...formData, delivery_zones_text: e.target.value })
            }
            rows={5}
            placeholder='[{"name":"Lagos","states":["Lagos"],"fee":2500},{"name":"Nationwide","states":["*"],"fee":6000}]'
          />
          <div className="grid sm:grid-cols-2 gap-6">
            <Input
              label="Returns window (days)"
              error={errors.returns_window_days}
              type="number"
              min={1}
              max={90}
              value={formData.returns_window_days}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  returns_window_days: e.target.value,
                })
              }
            />
            <Input
              label="Delivery areas (shown in Terms)"
              value={formData.delivery_areas}
              onChange={(e) =>
                setFormData({ ...formData, delivery_areas: e.target.value })
              }
              placeholder="Lagos and nationwide delivery across Nigeria"
            />
          </div>
          <Textarea
            label="Bank transfer details (shown after checkout; leave empty to share privately)"
            value={formData.bank_transfer_details}
            onChange={(e) =>
              setFormData({
                ...formData,
                bank_transfer_details: e.target.value,
              })
            }
            rows={3}
            placeholder="Bank name, account name, account number"
          />
        </div>

        {/* Order notifications */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold">Order notifications</h2>
            <p className="text-sm text-gray-500 mt-1">
              Where new-order alerts go. The sending keys themselves
              (Telegram bot token, Resend API key, webhook) are set once in
              Vercel environment variables for security — see the finish
              report. Leave both empty to turn alerts off.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <Input
              label="Notification email"
              error={errors.notification_email}
              type="email"
              value={formData.notification_email}
              onChange={(e) =>
                setFormData({ ...formData, notification_email: e.target.value })
              }
              placeholder="orders@yourshop.example"
            />
            <Input
              label="Telegram chat ID"
              error={errors.telegram_chat_id}
              value={formData.telegram_chat_id}
              onChange={(e) =>
                setFormData({ ...formData, telegram_chat_id: e.target.value })
              }
              placeholder="e.g. 123456789"
            />
          </div>
        </div>

        {/* Google Maps */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
          <h2 className="text-lg font-bold">Google Maps</h2>
          <Textarea
            label="Google Maps Embed HTML"
            value={formData.google_maps_embed || ""}
            onChange={(e) =>
              setFormData({ ...formData, google_maps_embed: e.target.value })
            }
            rows={3}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Button
            variant="primary"
            size="lg"
            type="submit"
            loading={mutation.isPending}
            disabled={Boolean(loadError) || conflict}
          >
            Save Settings
          </Button>
          <span className="text-sm text-gray-500" role="status">
            {dirtyFields.length
              ? `${dirtyFields.length} unsaved change${dirtyFields.length > 1 ? "s" : ""} — only changed fields are saved.`
              : "No unsaved changes."}
          </span>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-gray-100 p-8">
        <MfaSettings />
      </div>

      <TypedConfirmModal
        open={confirmSensitive}
        title="Save sensitive settings?"
        description="You are changing bank transfer details and/or order-notification destinations. Customers will be shown the bank details after checkout, and order alerts will go to the new destination. Check every digit before continuing."
        confirmLabel="Save sensitive settings"
        busy={mutation.isPending}
        onCancel={() => setConfirmSensitive(false)}
        onConfirm={() => {
          setConfirmSensitive(false);
          mutation.mutate();
        }}
      />
    </div>
  );
}
