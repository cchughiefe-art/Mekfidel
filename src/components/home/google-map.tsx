"use client";

import { useSettings } from "@/hooks/use-supabase-query";
import { Clock, MapPin } from "lucide-react";
import Link from "next/link";
import { googleMapsUrl } from "@/lib/utils/safe-content";

export function GoogleMapSection({
  title,
  subtitle,
}: { title?: string; subtitle?: string } = {}) {
  const { data: settings } = useSettings();
  const mapUrl = googleMapsUrl(settings?.google_maps_embed);

  return (
    <section className="section-padding bg-slate-50">
      <div className="container-custom">
        <div className="mb-12 text-center">
          <p className="eyebrow eyebrow-center mb-3">Find us</p>
          <h2 className="section-title">{title || "Visit Our Store"}</h2>
          <p className="section-subtitle mx-auto">
            {subtitle ||
              settings?.address ||
              "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos"}
          </p>
        </div>

        <div className="card overflow-hidden rounded-3xl">
          {mapUrl ? (
            <iframe
              title="Mekfidel store location"
              src={mapUrl}
              className="h-96 w-full border-0"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <div className="bg-gradient-to-br from-blue-50 to-white p-10 text-center">
              <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-white shadow-card ring-1 ring-blue-100">
                <MapPin className="h-8 w-8 text-red-600" aria-hidden="true" />
              </span>
              <p className="mx-auto max-w-md font-semibold text-slate-900">
                {settings?.address || "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos"}
              </p>
              {settings?.business_hours && (
                <p className="mt-2 text-slate-600">{settings.business_hours}</p>
              )}
            </div>
          )}
          <div className="flex flex-col gap-3 border-t border-slate-100 px-6 py-5 text-sm text-slate-700 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              {settings?.address ||
                "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos"}
            </p>
            <p className="flex shrink-0 items-center gap-4">
              {settings?.business_hours && (
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  {settings.business_hours}
                </span>
              )}
              <Link href="/contact" className="font-semibold text-blue-700 hover:text-blue-800">
                Contact the shop
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
