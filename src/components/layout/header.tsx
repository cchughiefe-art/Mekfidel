"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { useCart } from "@/providers/cart-provider";
import { useQuery } from "@tanstack/react-query";
import { safeUrl } from "@/lib/utils/safe-content";
import { useSettings } from "@/hooks/use-supabase-query";
import { displayPhone, telLink } from "@/lib/site/contact";
import {
  Menu,
  X,
  ShoppingCart,
  Search,
  Smartphone,
  ChevronRight,
  Phone,
  Clock,
  MapPin,
} from "lucide-react";
import dynamic from "next/dynamic";
import { fetchWithTimeout } from "@/lib/site/fetch-timeout";
import { ThemeToggle } from "./theme-toggle";

// Search overlay is code-split: only loaded when a visitor opens search.
const SearchOverlay = dynamic(
  () => import("./search-overlay").then((m) => m.SearchOverlay),
  { ssr: false },
);

const defaultNavigation = [
  { name: "Home", href: "/" },
  { name: "Products", href: "/products" },
  { name: "Phone Screen Compatibility", href: "/phone-screen-compatibility" },
  { name: "Services", href: "/services" },
  { name: "About", href: "/about" },
  { name: "Blog", href: "/blog" },
  { name: "Contact", href: "/contact" },
  { name: "FAQ", href: "/faq" },
];

export function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const pathname = usePathname();
  const { totalItems, openCart } = useCart();
  const { data: settings } = useSettings();
  const { data: menu } = useQuery({
    queryKey: ["public-navigation"],
    queryFn: async () => {
      const response = await fetchWithTimeout(
        "/api/navigation?location=header",
        {},
        8000,
      );
      if (!response.ok) throw new Error("Navigation unavailable");
      return response.json();
    },
  });
  const navigation =
    menu === undefined
      ? defaultNavigation
      : menu.map(
          (item: { label: string; url: string; is_new_tab: boolean }) => ({
            name: item.label,
            href: safeUrl(item.url),
            is_new_tab: item.is_new_tab,
          }),
        );

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isAdmin = pathname?.startsWith("/admin");

  if (isAdmin) return null;

  return (
    <>
      {/* Top Bar */}
      <div className="hidden bg-navy-950 text-sm text-white lg:block">
        <div className="container-custom flex items-center justify-between gap-6 py-2">
          <div className="flex items-center gap-6">
            {telLink(settings?.phone) && (
              <>
                <a
                  href={telLink(settings?.phone)!}
                  className="flex items-center gap-1.5 font-medium transition-colors hover:text-blue-200"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {displayPhone(settings?.phone)}
                </a>
                <span className="h-4 w-px bg-white/20" aria-hidden="true" />
              </>
            )}
            <span className="flex items-center gap-1.5 text-slate-200"><Clock className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />{settings?.business_hours || "Mon - Sat: 8AM - 6PM"}</span>
          </div>
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex min-w-0 items-center gap-1.5 text-slate-200">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
              <span className="truncate">
                {settings?.address ||
                  "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos"}
              </span>
            </span>
            <span className="hidden shrink-0 font-semibold text-white xl:block">
              {settings?.company_name || "Mekfidel Communication Ltd"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header
        className={cn(
          "sticky top-0 z-40 w-full border-b transition duration-300",
          isScrolled
            ? "border-slate-200/80 bg-white/95 shadow-header backdrop-blur-md dark:border-white/10 dark:bg-navy-950/95"
            : "border-transparent bg-white dark:bg-navy-950",
        )}
      >
        <div className="container-custom">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <Link href="/" className="group flex shrink-0 items-center gap-3" aria-label="Mekfidel home">
              {settings?.logo ? (
                <OptimizedImage
                  src={settings.logo}
                  alt={settings.company_name || "Mekfidel"}
                  width={80}
                  height={80}
                  sizes="40px"
                  className="h-11 w-11 rounded-xl object-contain ring-1 ring-slate-200 dark:ring-white/15"
                />
              ) : (
                <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-blue-600 shadow-cta transition-transform duration-300 group-hover:-translate-y-0.5">
                  <Smartphone className="h-6 w-6 text-white" aria-hidden="true" />
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white dark:ring-navy-950" aria-hidden="true" />
                </div>
              )}
              <div className="max-[420px]:hidden">
                <span className="block text-xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
                  Mekfidel
                </span>
                <span className="block text-[10px] font-bold uppercase leading-tight tracking-[0.22em] text-blue-700 dark:text-blue-300">
                  Communication
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav aria-label="Primary" className="hidden xl:flex items-center gap-1">
              {navigation.map(
                (item: {
                  name: string;
                  href: string;
                  is_new_tab?: boolean;
                }) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/" && pathname?.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      target={item.is_new_tab ? "_blank" : undefined}
                      rel={item.is_new_tab ? "noopener noreferrer" : undefined}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "relative px-3 py-2.5 rounded-lg text-sm font-semibold transition duration-200 after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-red-600 after:transition-transform after:duration-200",
                        isActive
                          ? "bg-blue-50 text-blue-700 after:scale-x-100 dark:bg-blue-600/20 dark:text-blue-200"
                          : "text-slate-600 after:scale-x-0 hover:bg-slate-50 hover:text-blue-700 hover:after:scale-x-100 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
                      )}
                    >
                      {item.name}
                    </Link>
                  );
                },
              )}
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsSearchOpen(true)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 ring-1 ring-transparent transition hover:bg-blue-50 hover:text-blue-700 hover:ring-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white dark:hover:ring-white/15 dark:focus-visible:ring-blue-400"
                aria-label="Search"
              >
                <Search className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                onClick={openCart}
                className="relative flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 ring-1 ring-transparent transition hover:bg-blue-50 hover:text-blue-700 hover:ring-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white dark:hover:ring-white/15 dark:focus-visible:ring-blue-400"
                aria-label={`Cart with ${totalItems} items`}
              >
                <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                {totalItems > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold tabular-nums text-white ring-2 ring-white dark:ring-navy-950">
                    {totalItems > 99 ? "99+" : totalItems}
                  </span>
                )}
              </button>

              <ThemeToggle />

              {/* Mobile Menu Toggle: solid brand blue, never white, so
                  it reads instantly in both day and night mode. */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-cta ring-1 ring-blue-700/40 transition hover:bg-blue-700 active:scale-95 active:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:ring-blue-400/50 dark:focus-visible:ring-blue-400 dark:focus-visible:ring-offset-navy-950 xl:hidden"
                aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-menu"
              >
                {isMobileMenuOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <div
          id="mobile-menu"
          className={cn(
            "xl:hidden overflow-hidden transition-all duration-300",
            isMobileMenuOpen
              ? "visible max-h-[600px] opacity-100"
              : "invisible max-h-0 opacity-0",
          )}
        >
          <div className="container-custom border-t border-slate-100 bg-white pb-5 pt-3 dark:border-white/10 dark:bg-navy-900">
            <nav aria-label="Mobile" className="space-y-1">
              {navigation.map(
                (item: {
                  name: string;
                  href: string;
                  is_new_tab?: boolean;
                }) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      target={item.is_new_tab ? "_blank" : undefined}
                      rel={item.is_new_tab ? "noopener noreferrer" : undefined}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "flex min-h-[48px] items-center justify-between rounded-xl border-l-4 px-4 py-3 text-sm font-semibold transition",
                        isActive
                          ? "border-red-600 bg-blue-50 text-blue-700 dark:bg-blue-600/20 dark:text-blue-200"
                          : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-blue-700 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white",
                      )}
                    >
                      {item.name}
                      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  );
                },
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* Search Overlay */}
      {isSearchOpen && <SearchOverlay onClose={() => setIsSearchOpen(false)} />}
    </>
  );
}
