"use client";
import { GoogleMapSection } from "@/components/home/google-map";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { contactFormSchema } from "@/lib/utils/validators";
import { useSettings } from "@/hooks/use-supabase-query";
import { displayPhone, telLink, whatsappLink } from "@/lib/site/contact";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { MapPin, Phone, Mail, Clock, MessageCircle, Send } from "lucide-react";
import toast from "react-hot-toast";

type ContactFormData = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
};

export interface ContactSettings {
  company_name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  business_hours?: string | null;
}

export default function ContactClient({
  initialSettings,
}: {
  initialSettings: ContactSettings;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: liveSettings } = useSettings();
  // Server-rendered settings first (cards are in the SSR HTML), refreshed
  // by the client query when it lands.
  const settings = liveSettings ?? initialSettings;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
  });

  const onSubmit = async (data: ContactFormData) => {
    setIsSubmitting(true);

    try {
      const whatsapp = whatsappLink(settings?.whatsapp);
      if (!whatsapp) {
        toast.error(
          "WhatsApp ordering is not set up yet. Please visit us in store or check back shortly.",
        );
        return;
      }

      const message = `Hello ${
        settings.company_name || "Mekfidel Communication"
      }

New Contact Message

Name: ${data.name}
Email: ${data.email}
Phone: ${data.phone || "N/A"}
Subject: ${data.subject || "N/A"}

Message:
${data.message}`;

      const whatsappUrl = whatsappLink(settings?.whatsapp, message)!;

      window.open(whatsappUrl, "_blank");

      toast.success("Opening WhatsApp...");
      reset();
    } catch (error) {
      console.error(error);
      toast.error("Unable to open WhatsApp.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen">
      <section className="gradient-hero py-16 md:py-24">
        <div className="container-custom text-center">
          <p className="eyebrow eyebrow-center eyebrow-light mb-4">Get in touch</p>
          <h1 className="mb-5 text-display-sm font-bold text-white sm:text-5xl lg:text-display">
            Contact Us
          </h1>
          <p className="mx-auto max-w-2xl text-lead text-blue-50">
            We would love to hear from you. Get in touch with us today.
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container-custom">
          <div className="grid gap-8 lg:grid-cols-3 lg:gap-10">
            <div className="space-y-6">
              {[
                {
                  icon: MapPin,
                  title: "Address",
                  content: settings?.address || "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos",
                },
                {
                  icon: Phone,
                  title: "Phone",
                  content:
                    displayPhone(settings?.phone) ||
                    "Call details are being updated — visit us in store or use the form below.",
                  href: telLink(settings?.phone) || undefined,
                },
                {
                  icon: Mail,
                  title: "Email",
                  content:
                    settings?.email ||
                    "Email is being set up — visit us in store or use the form below.",
                  href: settings?.email
                    ? `mailto:${settings.email}`
                    : undefined,
                },
                {
                  icon: Clock,
                  title: "Business Hours",
                  content: settings?.business_hours || "Mon - Sat: 8AM - 6PM",
                },
              ].map((item, idx) => {
                const Icon = item.icon;

                return (
                  <div key={idx} className="card card-hover flex items-start gap-4 p-6">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 ring-1 ring-inset ring-blue-100">
                      <Icon className="w-6 h-6 text-blue-600" />
                    </div>

                    <div>
                      <h3 className="mb-1 font-bold text-slate-900">
                        {item.title}
                      </h3>

                      {item.href ? (
                        <a
                          href={item.href}
                          className="font-medium text-slate-600 transition hover:text-blue-700"
                        >
                          {item.content}
                        </a>
                      ) : (
                        <p className="leading-relaxed text-slate-600">{item.content}</p>
                      )}
                    </div>
                  </div>
                );
              })}

              {whatsappLink(settings?.whatsapp) ? (
              <a
                href={whatsappLink(settings?.whatsapp)!}
                target="_blank"
                rel="noopener noreferrer"
                className="card card-hover flex items-center gap-4 p-6"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-green-50 ring-1 ring-inset ring-green-100">
                  <MessageCircle className="w-6 h-6 text-green-700" />
                </div>

                <div>
                  <h3 className="font-bold text-slate-900">Chat on WhatsApp</h3>
                  <p className="text-green-700 text-sm">
                    Message the shop directly
                  </p>
                </div>
              </a>
              ) : (
              <div className="card flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-green-50 ring-1 ring-inset ring-green-100">
                  <MessageCircle className="w-6 h-6 text-green-700" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Chat on WhatsApp</h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    WhatsApp ordering is being set up — visit us in store in
                    the meantime.
                  </p>
                </div>
              </div>
              )}
            </div>

            <div className="lg:col-span-2">
              <div className="card p-7 sm:p-10">
                <p className="eyebrow mb-3">Message the shop</p>
                <h2 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">Send Us a Message</h2>

                <p className="mb-8 leading-relaxed text-slate-600">
                  {whatsappLink(settings?.whatsapp)
                    ? "Fill out the form below and we'll open WhatsApp with your message ready to send."
                    : "Online messaging is being set up. Visit us at Alaba International Market, Lagos, or check back shortly."}
                </p>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-6">
                    <Input
                      label="Full Name"
                      placeholder="John Doe"
                      {...register("name")}
                      error={errors.name?.message}
                    />

                    <Input
                      label="Email Address"
                      type="email"
                      placeholder="john@example.com"
                      {...register("email")}
                      error={errors.email?.message}
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-6">
                    <Input
                      label="Phone Number"
                      {...register("phone")}
                      error={errors.phone?.message}
                    />

                    <Input
                      label="Subject"
                      {...register("subject")}
                      error={errors.subject?.message}
                    />
                  </div>

                  <Textarea
                    label="Message"
                    rows={5}
                    {...register("message")}
                    error={errors.message?.message}
                  />

                  <Button
                    variant="primary"
                    size="lg"
                    type="submit"
                    loading={isSubmitting}
                  >
                    <Send className="w-5 h-5 mr-2" />
                    Send via WhatsApp
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>

      <GoogleMapSection />
    </div>
  );
}
