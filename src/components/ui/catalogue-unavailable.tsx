"use client";

import Link from "next/link";
import { MessageCircle, RefreshCw, Store } from "lucide-react";
import { useSettings } from "@/hooks/use-supabase-query";
import { whatsappLink } from "@/lib/site/contact";

/**
 * Shown when the catalogue/CMS cannot be reached (e.g. the Supabase project
 * is paused). The shop can still take orders manually, so the primary path
 * is WhatsApp when a real number is configured, otherwise the contact page.
 */
export function CatalogueUnavailable({
  title = "Catalogue temporarily unavailable",
  message = "Our online catalogue is having a technical issue right now. You can still order: tell us the part and your phone model and we will confirm availability and price.",
  onRetry,
  whatsappHref,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  /** Server-known WhatsApp link; falls back to client settings. */
  whatsappHref?: string | null;
}) {
  const { data: settings } = useSettings();
  const whatsapp =
    whatsappHref ??
    whatsappLink(
      settings?.whatsapp,
      "Hello Mekfidel, your website catalogue is unavailable and I want to order a part.",
    );
  return (
    <div className="flex flex-col items-center justify-center px-4 py-16">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary-50">
        <Store className="h-10 w-10 text-primary-500" />
      </div>
      <h3 className="mb-2 text-xl font-semibold text-gray-900">{title}</h3>
      <p className="mb-6 max-w-md text-center text-gray-500">{message}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary inline-flex items-center gap-2"
          >
            <MessageCircle className="h-4 w-4" /> Order on WhatsApp
          </a>
        ) : (
          <Link href="/contact" className="btn-primary">
            Contact the shop to order
          </Link>
        )}
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-outline inline-flex items-center gap-2">
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        )}
      </div>
    </div>
  );
}
