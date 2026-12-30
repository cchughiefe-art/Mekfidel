"use client";
import { saveAdminRecord } from "@/lib/utils/admin-actions";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import toast from "react-hot-toast";

export default function AdminSEOPage() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  const { data: settings, isLoading, error: loadError, refetch } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("settings")
        .select("*")
        .single();
      if (queryError1) throw queryError1;
      return data;
    },
  });

  const [formData, setFormData] = useState({
    seo_title: "",
    seo_description: "",
    seo_keywords: "",
  });

  const initialized = useRef(false);
  useEffect(() => {
    if (settings && !initialized.current) {
      initialized.current = true;
      setFormData({
        seo_title: settings.seo_title || "",
        seo_description: settings.seo_description || "",
        seo_keywords: settings.seo_keywords || "",
      });
    }
  }, [settings]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [host, setHost] = useState("");
  useEffect(() => {
    // Hostname is only known in the browser; set it after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHost(window.location.hostname);
  }, []);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!formData.seo_title.trim()) next.seo_title = "SEO title is required";
    else if (formData.seo_title.trim().length > 70)
      next.seo_title = `Title is ${formData.seo_title.trim().length} characters — search results usually cut off around 60. Shorten it.`;
    if (!formData.seo_description.trim())
      next.seo_description = "Meta description is required";
    else if (formData.seo_description.trim().length > 180)
      next.seo_description = `Description is ${formData.seo_description.trim().length} characters — aim for 150–160 so it is not cut off.`;
    else if (formData.seo_description.trim().length < 50)
      next.seo_description = "Description is very short — aim for 120–160 characters describing the shop.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      await saveAdminRecord(
        "settings",
        {
          seo_title: formData.seo_title.trim(),
          seo_description: formData.seo_description.trim(),
          seo_keywords: formData.seo_keywords.trim(),
        },
        settings?.id,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      toast.success("SEO settings updated");
    },
    onError: (error) => toast.error(error.message),
  });

  if (isLoading) return <Spinner size="lg" />;
  if (loadError)
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        <p className="font-semibold">SEO settings could not be loaded, so saving is disabled.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">SEO</h1>
        <p className="text-gray-500 mt-1">Manage search engine optimization</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-6">
        <h2 className="text-lg font-bold">Meta Tags</h2>
        <Input
          label={`SEO Title (${formData.seo_title.trim().length}/60 characters)`}
          error={errors.seo_title}
          value={formData.seo_title}
          onChange={(e) =>
            setFormData({ ...formData, seo_title: e.target.value })
          }
        />
        <Textarea
          label={`Meta Description (${formData.seo_description.trim().length}/160 characters)`}
          error={errors.seo_description}
          value={formData.seo_description}
          onChange={(e) =>
            setFormData({ ...formData, seo_description: e.target.value })
          }
          rows={3}
        />
        <Input
          label="Meta Keywords (comma separated)"
          value={formData.seo_keywords}
          onChange={(e) =>
            setFormData({ ...formData, seo_keywords: e.target.value })
          }
        />

        <div className="bg-blue-50 rounded-xl p-4 text-sm text-blue-800">
          <p className="font-semibold mb-1">SEO Preview</p>
          <p className="text-blue-600 text-lg font-medium">
            {formData.seo_title || "Mekfidel Communication Ltd"}
          </p>
          <p className="text-green-700 text-sm">{host || "your shop domain"}</p>
          <p className="text-gray-600">
            {formData.seo_description ||
              "Phone repair tools, replacement screens and spare parts."}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => validate() && mutation.mutate()}
          loading={mutation.isPending}
        >
          Save SEO Settings
        </Button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-4">
        <h2 className="text-lg font-bold">SEO checklist</h2>
        <ul className="space-y-3">
          {[
            {
              done: Boolean(formData.seo_title.trim()) && formData.seo_title.trim().length <= 70,
              label: "SEO title set and within display length",
            },
            {
              done:
                formData.seo_description.trim().length >= 50 &&
                formData.seo_description.trim().length <= 180,
              label: "Meta description set and within display length",
            },
            {
              done: Boolean(formData.seo_keywords.trim()),
              label: "Meta keywords set (minor ranking factor)",
            },
            {
              done: Boolean(settings?.company_name),
              label: "Company name set in Business settings (used in page titles)",
            },
            {
              done: Boolean(settings?.logo),
              label: "Logo uploaded in Business settings (used for social previews)",
            },
          ].map((item) => (
            <li key={item.label} className="flex items-center gap-3 text-sm text-gray-600">
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${item.done ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}
              >
                {item.done ? "✓" : "!"}
              </span>
              <span>
                {item.label}
                <span className="sr-only">{item.done ? " — done" : " — needs attention"}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-gray-500">
          Technical items (sitemap, robots.txt, canonical URLs, structured
          data, Open Graph/Twitter tags) are generated by the site itself and
          do not need action here.
        </p>
      </div>
    </div>
  );
}
