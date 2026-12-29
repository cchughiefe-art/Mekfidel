"use client";

import { MessageCircle } from "lucide-react";
import { useSettings } from "@/hooks/use-supabase-query";
import { whatsappLink } from "@/lib/site/contact";

export function WhatsAppButton() {
  const { data: settings } = useSettings();
  const href = whatsappLink(
    settings?.whatsapp,
    "Hello! I visited Mekfidel Communication Ltd website and I have a question.",
  );
  // No real number configured yet: hide rather than link a placeholder.
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="whatsapp-float relative"
      aria-label="Chat on WhatsApp"
    >
      <MessageCircle className="w-6 h-6" /><span className="sr-only">Chat on WhatsApp</span><span aria-hidden="true" className="absolute right-0 top-0 h-3 w-3 rounded-full bg-accent-400 ring-2 ring-white" />
    </a>
  );
}
