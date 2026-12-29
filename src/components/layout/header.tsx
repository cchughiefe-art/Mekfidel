"use client";
import { OptimizedImage } from "@/components/ui/optimized-image";

import { Modal } from "@/components/ui/modal";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { useCart } from "@/providers/cart-provider";
import { useQuery } from "@tanstack/react-query";
import { safeUrl } from "@/lib/utils/safe-content";
import { useSettings } from "@/hooks/use-supabase-query";
import { displayPhone, telLink, whatsappLink } from "@/lib/site/contact";
import {
  Menu,
  X,
  ShoppingCart,
  Search,
  Smartphone,
  ChevronRight,
  Phone,
  MapPin,
  Clock,
  MessageCircle,
} from "lucide-react";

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
      const response = await fetch("/api/navigation?location=header");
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
      <div className="hidden lg:block bg-ink-950 text-ink-100 text-[13px]">
        <div className="container-custom flex items-center justify-between py-2">
          <div className="flex items-center gap-6">
            {telLink(settings?.phone) && (
              <>
                <a
                  href={telLink(settings?.phone)!}
                  className="flex items-center gap-1.5 hover:text-accent-300 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {displayPhone(settings?.phone)}
                </a>
                <span className="text-ink-600">|</span>
              </>
            )}
            <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-accent-400" />{settings?.business_hours || "Mon - Sat: 8AM - 6PM"}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-ink-200">
              <MapPin className="w-3.5 h-3.5 text-accent-400" />
              {settings?.address || "Shop 13, PK Plaza, Fancy and Furniture, Alaba International Market, Lagos"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header
        className={cn(
          "sticky top-0 z-40 w-full transition-all duration-300",
          // NOTE: opacity modifier must be on Tailwind's 5-step scale
          // (bg-white/92 generates no class, leaving the sticky header
          // transparent over dark heroes/maps with unreadable dark text).
          isScrolled ? "bg-white/95 backdrop-blur-xl shadow-card border-b border-ink-100" : "bg-white border-b border-ink-100/70",
        )}
      >
        <div className="container-custom">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2.5">
              {settings?.logo ? (
                <OptimizedImage
                  src={settings.logo}
                  alt={settings.company_name || "Mekfidel"}
                  className="w-10 h-10 rounded-xl object-contain"
                />
              ) : (
                <div className="relative w-11 h-11 ink-panel rounded-2xl flex items-center justify-center shadow-lift">
                  <Smartphone className="w-6 h-6 text-white" />
                  <span className="absolute -right-0.5 -top-0.5 w-2.5 h-2.5 rounded-full bg-accent-400 ring-2 ring-white" />
                </div>
              )}
              <div>
                <span className="font-display text-xl font-bold text-ink-950 block leading-tight">
                  Mekfidel
                </span>
                <span className="text-[10px] font-bold text-primary-700 block leading-tight tracking-[0.22em] uppercase">
                  Communication
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden xl:flex items-center gap-1">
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
                        "px-3.5 py-2 rounded-full text-sm font-semibold transition-all duration-200",
                        isActive
                          ? "text-white bg-ink-950 shadow-soft"
                          : "text-ink-700 hover:text-primary-700 hover:bg-primary-50",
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
                className="p-2.5 hover:bg-primary-50 rounded-full transition-colors"
                aria-label="Search"
              >
                <Search className="w-5 h-5 text-gray-600" />
              </button>

              <button
                onClick={openCart}
                className="relative p-2.5 hover:bg-primary-50 rounded-full transition-colors"
                aria-label={`Cart with ${totalItems} items`}
              >
                <ShoppingCart className="w-5 h-5 text-gray-600" />
                {totalItems > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-accent-400 text-ink-950 text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                    {totalItems > 99 ? "99+" : totalItems}
                  </span>
                )}
              </button>

              {whatsappLink(settings?.whatsapp, "Hello Mekfidel, I need help finding the right phone part.") && (
                <a
                  href={whatsappLink(settings?.whatsapp, "Hello Mekfidel, I need help finding the right phone part.")!}
                  target="_blank" rel="noopener noreferrer"
                  className="hidden md:inline-flex btn-whatsapp !px-4 !py-2.5 text-sm ml-1"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp us
                </a>
              )}
              {/* Mobile Menu Toggle */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="xl:hidden p-2.5 hover:bg-primary-50 rounded-full transition-colors"
                aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5 text-gray-600" />
                ) : (
                  <Menu className="w-5 h-5 text-gray-600" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <div
          className={cn(
            "xl:hidden overflow-hidden transition-all duration-300",
            isMobileMenuOpen
              ? "max-h-[600px] opacity-100"
              : "max-h-0 opacity-0",
          )}
        >
          <div className="container-custom pb-4 border-t border-gray-100 pt-2">
            <nav className="space-y-1">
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
                        "flex items-center justify-between px-4 py-3.5 rounded-2xl text-[15px] font-semibold transition-all",
                        isActive
                          ? "text-white bg-ink-950"
                          : "text-ink-700 hover:bg-primary-50",
                      )}
                    >
                      {item.name}
                      <ChevronRight className="w-4 h-4" />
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

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{
    products: Array<{
      id: string;
      slug: string;
      name: string;
      price: number;
      images: string[];
      category?: { name: string };
    }>;
    posts: Array<{ id: string; slug: string; title: string; excerpt?: string }>;
  }>({ products: [], posts: [] });
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    if (query.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setSearchError("");
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Search failed");
        if (!controller.signal.aborted) setResults(data);
      } catch {
        if (!controller.signal.aborted) {
          setSearchError("Search could not be loaded. Try again.");
          setResults({ products: [], posts: [] });
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const visibleResults =
    query.length >= 2 ? results : { products: [], posts: [] };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Search the website"
      size="full"
    >
      <div className="p-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <Search className="w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search products and blog"
            placeholder="Search products and blog…"
            className="flex-1 text-lg outline-none bg-transparent"
            autoFocus
          />
          <button
            aria-label="Close search"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="max-h-96 overflow-y-auto p-4">
        {searchError && (
          <p role="alert" className="text-sm text-red-600">
            {searchError}
          </p>
        )}
        {loading && (
          <div className="flex justify-center py-8">
            <div className="animate-spin w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full" />
          </div>
        )}
        {!loading &&
          !searchError &&
          visibleResults.products.length === 0 &&
          visibleResults.posts.length === 0 &&
          query.length >= 2 && (
            <p className="text-center text-gray-500 py-8">
              No results found for &quot;{query}&quot;
            </p>
          )}
        {visibleResults.products.length > 0 && (
          <div className="mb-6">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Products
            </h4>
            <div className="space-y-2">
              {visibleResults.products.map((product) => (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  onClick={onClose}
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 transition-colors"
                >
                  <div className="w-12 h-12 rounded-lg bg-gray-100 flex-shrink-0 overflow-hidden">
                    {product.images?.[0] ? (
                      <OptimizedImage
                        src={product.images[0]}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <Smartphone className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{product.name}</p>
                    <p className="text-sm text-gray-500">
                      ₦{product.price?.toLocaleString()}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
        {visibleResults.posts.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Blog Posts
            </h4>
            <div className="space-y-2">
              {visibleResults.posts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  onClick={onClose}
                  className="block p-2 rounded-xl hover:bg-gray-50 transition-colors"
                >
                  <p className="font-medium text-gray-900">{post.title}</p>
                  <p className="text-sm text-gray-500">{post.excerpt}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
