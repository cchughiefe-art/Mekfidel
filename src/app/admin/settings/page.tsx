"use client";
import { saveAdminRecord } from "@/lib/utils/admin-actions";
import { OptimizedImage } from "@/components/ui/optimized-image";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { uploadFile } from "@/lib/utils/supabase-storage";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Upload } from "lucide-react";
import toast from "react-hot-toast";

export default function AdminSettingsPage() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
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

  const [formData, setFormData] = useState({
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
    social_media: {
      facebook: "",
      instagram: "",
      twitter: "",
      linkedin: "",
      youtube: "",
      tiktok: "",
    },
  });

  const [logoFile, setLogoFile] = useState<File | null>(null);

  useEffect(() => {
    if (settings) {
      // The editable form intentionally takes a snapshot of the fetched settings.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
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
        bank_transfer_details: settings.bank_transfer_details || "",
        notification_email: settings.notification_email || "",
        telegram_chat_id: settings.telegram_chat_id || "",
        social_media: settings.social_media || {
          facebook: "",
          instagram: "",
          twitter: "",
          linkedin: "",
          youtube: "",
          tiktok: "",
        },
      });
    }
  }, [settings]);

  const mutation = useMutation({
    mutationFn: async () => {
      let logo = settings?.logo;
      if (logoFile) {
        const result = await uploadFile("logos", logoFile);
        if (result) logo = result.url;
      }

      const { delivery_zones_text, ...rest } = formData;
      let delivery_zones: unknown = [];
      if (delivery_zones_text.trim()) {
        try {
          delivery_zones = JSON.parse(delivery_zones_text);
        } catch {
          throw new Error(
            'Delivery zones must be valid JSON, e.g. [{"name":"Lagos","states":["Lagos"],"fee":2500},{"name":"Nationwide","states":["*"],"fee":6000}]',
          );
        }
      }
      await saveAdminRecord(
        "settings",
        {
          ...rest,
          delivery_zones,
          returns_window_days: Number(formData.returns_window_days) || 7,
          logo,
        },
        settings?.id,
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      await queryClient.refetchQueries({ queryKey: ["settings"] });
      setLogoFile(null);
      toast.success("Settings saved");
    },
    onError: (error) => toast.error(error.message),
  });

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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-8"
      >
        {/* Company Info */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
          <h2 className="text-lg font-bold">Company Information</h2>
          <div className="grid sm:grid-cols-2 gap-6">
            <Input
              label="Company Name"
              value={formData.company_name}
              onChange={(e) =>
                setFormData({ ...formData, company_name: e.target.value })
              }
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Logo
              </label>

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
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
            />
            <Input
              label="WhatsApp Number"
              value={formData.whatsapp}
              onChange={(e) =>
                setFormData({ ...formData, whatsapp: e.target.value })
              }
            />
          </div>
          <Input
            label="Email"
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
              type="email"
              value={formData.notification_email}
              onChange={(e) =>
                setFormData({ ...formData, notification_email: e.target.value })
              }
              placeholder="orders@yourshop.example"
            />
            <Input
              label="Telegram chat ID"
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

        <Button
          variant="primary"
          size="lg"
          type="submit"
          loading={mutation.isPending}
        >
          Save All Settings
        </Button>
      </form>
    </div>
  );
}
