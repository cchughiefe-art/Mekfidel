import { publicSettings } from "@/lib/supabase/public";
import ContactClient from "./contact-client";

// Server-rendered so phone/email/WhatsApp cards are in the first HTML
// (previously they only appeared after a client-side settings fetch, and
// never for no-JS visitors). Only public settings fields are passed down.
export default async function ContactPage() {
  const settings = await publicSettings();
  return (
    <ContactClient
      initialSettings={{
        company_name: settings.company_name,
        address: settings.address,
        phone: settings.phone,
        email: settings.email,
        whatsapp: settings.whatsapp,
        business_hours: settings.business_hours,
      }}
    />
  );
}
