"use client";
import { GoogleMapSection } from "@/components/home/google-map";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { contactFormSchema } from "@/lib/utils/validators";
import { useSettings } from "@/hooks/use-supabase-query";
import { displayPhone, telLink, whatsappLink } from "@/lib/site/contact";
import {
  ArrowUpRight,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";

type ContactFormData = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
};

const labelClass = "block text-sm font-semibold text-ink-900";
const fieldClass =
  "min-h-[3.25rem] w-full rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-ink-950 placeholder:text-slate-400 transition focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/20 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-500/20";
const errorClass = "text-sm font-medium text-red-600";

export default function ContactPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: settings } = useSettings();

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
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-accent-500/10 blur-3xl"
        />
        <div className="container-custom relative py-16 md:py-24">
          <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
            <span aria-hidden="true" className="h-px w-10 bg-accent-400" />
            Get in touch
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-bold tracking-tight md:text-6xl">
            Contact Us
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">
            We would love to hear from you. Ask about a part, confirm
            compatibility, or check availability before you order.
          </p>
        </div>
      </section>

      <section className="bg-primary-50/40 py-14 md:py-20">
        <div className="container-custom">
          <div className="grid gap-8 lg:grid-cols-3 lg:gap-12">
            <div className="space-y-5">
              {[
                {
                  icon: MapPin,
                  title: "Address",
                  content: settings?.address || "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos",
                },
                ...(displayPhone(settings?.phone)
                  ? [
                      {
                        icon: Phone,
                        title: "Phone",
                        content: displayPhone(settings?.phone)!,
                        href: telLink(settings?.phone) || undefined,
                      },
                    ]
                  : []),
                ...(settings?.email
                  ? [
                      {
                        icon: Mail,
                        title: "Email",
                        content: settings.email,
                        href: `mailto:${settings.email}`,
                      },
                    ]
                  : []),
                {
                  icon: Clock,
                  title: "Business Hours",
                  content: settings?.business_hours || "Mon - Sat: 8AM - 6PM",
                },
              ].map((item, idx) => {
                const Icon = item.icon;

                return (
                  <div
                    key={idx}
                    className="flex items-start gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:border-primary-200 hover:shadow-md"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-50 ring-1 ring-primary-100">
                      <Icon className="h-6 w-6 text-primary-700" aria-hidden="true" />
                    </div>

                    <div className="min-w-0">
                      <h2 className="mb-1 font-display text-base font-semibold tracking-tight text-ink-950">
                        {item.title}
                      </h2>

                      {item.href ? (
                        <a
                          href={item.href}
                          className="break-words leading-relaxed text-slate-600 underline-offset-4 transition hover:text-primary-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                        >
                          {item.content}
                        </a>
                      ) : (
                        <p className="leading-relaxed text-slate-600">
                          {item.content}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {whatsappLink(settings?.whatsapp) && (
                <a
                  href={whatsappLink(settings?.whatsapp)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative flex items-center gap-4 overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-sm transition hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/50"
                >
                  <div
                    aria-hidden="true"
                    className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary-500/30 blur-2xl"
                  />
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-500/20 ring-1 ring-primary-400/30">
                    <MessageCircle className="h-6 w-6 text-primary-300" aria-hidden="true" />
                  </div>

                  <div className="relative min-w-0 flex-1">
                    <h2 className="font-display text-base font-semibold tracking-tight">
                      Chat on WhatsApp
                    </h2>
                    <p className="text-sm text-primary-300">
                      Quickest response time
                    </p>
                  </div>
                  <ArrowUpRight
                    className="relative h-5 w-5 shrink-0 text-white/60 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-400"
                    aria-hidden="true"
                  />
                </a>
              )}
            </div>

            <div className="lg:col-span-2">
              <div className="rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm md:p-12">
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-primary-600">
                  Send a message
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-ink-950 md:text-3xl">
                  Send Us a Message
                </h2>

                <p className="mb-8 mt-3 leading-relaxed text-slate-500">
                  {whatsappLink(settings?.whatsapp)
                    ? "Fill out the form below and we'll open WhatsApp with your message ready to send."
                    : "Online messaging is being set up. Visit us at Alaba International Market, Lagos, or check back shortly."}
                </p>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="contact-name" className={labelClass}>
                        Full Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        autoComplete="name"
                        placeholder="John Doe"
                        aria-invalid={!!errors.name}
                        aria-describedby={errors.name ? "contact-name-error" : undefined}
                        className={fieldClass}
                        {...register("name")}
                      />
                      {errors.name && (
                        <p id="contact-name-error" role="alert" className={errorClass}>
                          {errors.name.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="contact-email" className={labelClass}>
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        autoComplete="email"
                        placeholder="john@example.com"
                        aria-invalid={!!errors.email}
                        aria-describedby={errors.email ? "contact-email-error" : undefined}
                        className={fieldClass}
                        {...register("email")}
                      />
                      {errors.email && (
                        <p id="contact-email-error" role="alert" className={errorClass}>
                          {errors.email.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="contact-phone" className={labelClass}>
                        Phone Number
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        autoComplete="tel"
                        aria-invalid={!!errors.phone}
                        aria-describedby={errors.phone ? "contact-phone-error" : undefined}
                        className={fieldClass}
                        {...register("phone")}
                      />
                      {errors.phone && (
                        <p id="contact-phone-error" role="alert" className={errorClass}>
                          {errors.phone.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="contact-subject" className={labelClass}>
                        Subject
                      </label>
                      <input
                        id="contact-subject"
                        type="text"
                        aria-invalid={!!errors.subject}
                        aria-describedby={errors.subject ? "contact-subject-error" : undefined}
                        className={fieldClass}
                        {...register("subject")}
                      />
                      {errors.subject && (
                        <p id="contact-subject-error" role="alert" className={errorClass}>
                          {errors.subject.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="contact-message" className={labelClass}>
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      aria-invalid={!!errors.message}
                      aria-describedby={errors.message ? "contact-message-error" : undefined}
                      className={`${fieldClass} min-h-[9rem] resize-y`}
                      {...register("message")}
                    />
                    {errors.message && (
                      <p id="contact-message-error" role="alert" className={errorClass}>
                        {errors.message.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-[3.5rem] w-full items-center justify-center gap-2 rounded-2xl bg-primary-600 px-8 py-4 text-lg font-bold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40 active:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-5 w-5" aria-hidden="true" />
                    )}
                    Send via WhatsApp
                  </button>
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
