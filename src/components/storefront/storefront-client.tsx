"use client";

import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDownRight,
  ArrowRight,
  Award,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Factory,
  FileText,
  Leaf,
  Loader2,
  Mail,
  MapPin,
  MapPinned,
  Menu,
  MessageCircle,
  Minus,
  Navigation,
  Package,
  Phone,
  PhoneCall,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sprout,
  Trash2,
  Truck,
  Wheat,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  quoteRequestSchema,
  type QuoteRequestFormInput,
  type QuoteRequestFormValues,
} from "@/lib/validations/quote-request";
import { submitQuoteRequestAction } from "@/app/actions/quote-request";
import { calculateDocumentTotals } from "@/lib/calculations";
import { cn, formatPKR } from "@/lib/utils";
import type { Product, ProductCategory, RequestedProductItem } from "@/types/database";

interface StorefrontClientProps {
  products: Product[];
  whatsappNumber: string;
}

const CART_STORAGE_KEY = "rehman_agro_cart_v1";
const CART_EVENT = "rehman-agro-cart-change";
const EMPTY_CART: RequestedProductItem[] = [];

let cachedCartRaw: string | null = null;
let cachedCartItems: RequestedProductItem[] = EMPTY_CART;

function readCartSnapshot(): RequestedProductItem[] {
  if (typeof window === "undefined") return EMPTY_CART;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedCartRaw) return cachedCartItems;
    cachedCartRaw = raw;
    if (!raw) {
      cachedCartItems = EMPTY_CART;
      return cachedCartItems;
    }
    const parsed = JSON.parse(raw);
    cachedCartItems = Array.isArray(parsed) ? (parsed as RequestedProductItem[]) : EMPTY_CART;
    return cachedCartItems;
  } catch {
    return EMPTY_CART;
  }
}

function subscribeCart(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener("storage", onChange);
  window.addEventListener(CART_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CART_EVENT, onChange);
  };
}

function writeCartStorage(next: RequestedProductItem[]) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    cachedCartRaw = raw;
    cachedCartItems = next;
    window.localStorage.setItem(CART_STORAGE_KEY, raw);
    window.dispatchEvent(new Event(CART_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

const CATEGORY_TABS: Array<{ value: "all" | ProductCategory; label: string }> = [
  { value: "all", label: "All Products" },
  { value: "fertilizer", label: "Fertilizers" },
  { value: "pesticide", label: "Pesticides" },
  { value: "seed", label: "Seeds" },
];

const FEATURED_BRANDS = [
  { id: "FFC", label: "FFC", dot: "bg-primary", text: "text-primary" },
  { id: "Engro", label: "ENGRO", dot: "bg-accent", text: "text-accent" },
  { id: "Fatima", label: "FATIMA", dot: "bg-primary", text: "text-primary" },
];

function getCategoryIcon(category: ProductCategory) {
  switch (category) {
    case "fertilizer":
      return Leaf;
    case "pesticide":
      return ShieldCheck;
    case "seed":
      return Wheat;
  }
}

export function StorefrontClient({
  products,
  whatsappNumber,
}: StorefrontClientProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ProductCategory>("all");
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persistent Shopping Cart / Quote Cart (SSR-safe via useSyncExternalStore)
  const cart = useSyncExternalStore(
    subscribeCart,
    readCartSnapshot,
    () => EMPTY_CART
  );
  const setCart = (
    updater:
      | RequestedProductItem[]
      | ((prev: RequestedProductItem[]) => RequestedProductItem[])
  ) => {
    const prev = readCartSnapshot();
    const next = typeof updater === "function" ? updater(prev) : updater;
    writeCartStorage(next);
  };

  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState(false);
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [lastSubmittedSummary, setLastSubmittedSummary] = useState<string>("");
  const [isSubmitting, startSubmitTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<QuoteRequestFormInput, unknown, QuoteRequestFormValues>({
    resolver: zodResolver(quoteRequestSchema),
    defaultValues: {
      name: "",
      phone: "",
      company: "",
      message: "",
      requested_products: [],
    },
  });

  const productImageById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const p of products) {
      map.set(p.id, p.image_url);
    }
    return map;
  }, [products]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.brand?.trim()) set.add(p.brand.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const categoryCounts = useMemo(() => {
    const counts = { fertilizer: 0, pesticide: 0, seed: 0 };
    for (const p of products) {
      if (p.category in counts) counts[p.category] += 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
      if (
        brandFilter !== "all" &&
        !p.brand.toLowerCase().includes(brandFilter.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      return [p.name, p.brand, p.packing, p.uom, p.category]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [products, search, categoryFilter, brandFilter]);

  const totalCartQty = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  // Use shared pure calculation engine for live cart subtotal
  const cartTotals = useMemo(
    () =>
      calculateDocumentTotals({
        items: cart.map((item) => ({
          qty: item.qty,
          price: item.price ?? 0,
          gst_percent: 0,
        })),
      }),
    [cart]
  );

  const addToCart = (product: Product, openDrawer = false) => {
    setQuoteSubmitted(false);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === product.id);
      if (idx !== -1) {
        return prev.map((item, i) =>
          i === idx
            ? { ...item, qty: item.qty + 1, price: Number(product.price) }
            : item
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          qty: 1,
          uom: product.uom,
          price: Number(product.price),
        },
      ];
    });
    if (openDrawer) {
      setQuoteDrawerOpen(true);
    } else {
      toast.success(`Added ${product.name} to cart`);
    }
  };

  const updateProductCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product_id === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const updateCartQtyAtIndex = (index: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item, i) => (i === index ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const openGeneralQuote = (prefillMessage?: string) => {
    setQuoteSubmitted(false);
    if (prefillMessage) {
      reset({
        name: "",
        phone: "",
        company: "",
        message: prefillMessage,
        requested_products: [],
      });
    }
    setQuoteDrawerOpen(true);
  };

  const handleCategoryCardClick = (cat: ProductCategory) => {
    setCategoryFilter(cat);
    setBrandFilter("all");
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleBrandClick = (brand: string) => {
    setBrandFilter((prev) => (prev === brand ? "all" : brand));
    setCategoryFilter("all");
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  };

  const onSubmitQuote = (values: QuoteRequestFormValues) => {
    startSubmitTransition(async () => {
      const payload: QuoteRequestFormInput = {
        ...values,
        requested_products: cart,
      };
      const res = await submitQuoteRequestAction(payload);
      if (res.error) {
        toast.error(res.error);
        return;
      }

      const itemsSummary =
        cart.length > 0
          ? cart
              .map(
                (i) =>
                  `• ${i.qty}× ${i.name} (${formatPKR((i.price ?? 0) * i.qty)})`
              )
              .join("\n")
          : "• General Bulk / Farm Quotation";

      const waText = [
        `Assalam-o-Alaikum Rehman Agro Traders,`,
        `I just submitted a quotation order from your website:`,
        `Name: ${values.name}${values.company ? ` (${values.company})` : ""}`,
        `Phone: ${values.phone}`,
        `Cart Items:\n${itemsSummary}`,
        cart.length > 0 ? `Estimated Total: ${formatPKR(cartTotals.sub_total)}` : "",
        values.message ? `Note: ${values.message}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      setLastSubmittedSummary(waText);
      setQuoteSubmitted(true);
      setCart([]);
      reset({ name: "", phone: "", company: "", message: "", requested_products: [] });
      toast.success("Order / Quotation request submitted! We will contact you shortly.");
    });
  };

  const waDirectUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    "Assalam-o-Alaikum Rehman Agro Traders, I would like to inquire about fertilizer/pesticide/seed rates."
  )}`;

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary focus:font-label"
      >
        Skip to main content
      </a>

      {/* Top Utility Bar (Desktop) */}
      <div className="hidden md:block bg-[#0F2C3F] text-slate-200 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-9 flex items-center justify-between text-[12px]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Kalar Wali, Tehsil Jatoi, District Muzaffargarh
            </span>
            <span className="text-white/25">|</span>
            <span>Mon–Sat • 8:00 AM – 7:00 PM</span>
            <span className="text-white/25">|</span>
            <span className="tabular-nums text-emerald-300 font-label">NTN: 7310235</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={waDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-label"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Support
            </a>
            <span className="text-white/25">|</span>
            <Link
              href="/admin/login"
              className="text-slate-200 hover:text-white font-label transition-colors"
            >
              Admin Portal
            </Link>
          </div>
        </div>
      </div>

      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b border-outline-variant shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#133C55] to-[#15803D] text-on-primary flex items-center justify-center shrink-0 shadow-xs">
              <Sprout className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md sm:text-headline-sm tracking-tight text-primary leading-none truncate">
                REHMAN AGRO TRADERS
              </span>
              <span className="font-body text-[11.5px] text-text-secondary mt-1 hidden sm:block">
                Fertilizers, Pesticides &amp; Certified Seeds
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {[
              { href: "#home", label: "Home" },
              { href: "#products", label: "Products" },
              { href: "#brands", label: "Brands" },
              { href: "#about", label: "Why Us" },
              { href: "#contact", label: "Contact" },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-3.5 py-2 rounded-md font-label text-label-lg text-text-secondary hover:bg-surface-variant hover:text-primary transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setQuoteSubmitted(false);
                setQuoteDrawerOpen(true);
              }}
              aria-label={`Open cart (${totalCartQty} items)`}
              className="relative inline-flex items-center gap-2 h-10 px-3.5 rounded-md bg-surface-tinted border border-outline-variant text-primary hover:bg-primary-container hover:border-primary/30 font-label text-label-md transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              {totalCartQty > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-accent text-on-accent font-label text-label-sm tabular-nums">
                  {totalCartQty}
                </span>
              )}
            </button>

            <a
              href="tel:03002324203"
              className="hidden sm:inline-flex items-center justify-center gap-2 h-10 px-4 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-[#0e2f44] shadow-xs transition-colors tabular-nums"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              <span>0300-2324203</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface border border-outline-variant text-on-surface hover:bg-surface-variant cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-outline-variant bg-surface px-4 py-4 flex flex-col gap-2"
          >
            {[
              { href: "#home", label: "Home" },
              { href: "#products", label: "Product Catalog" },
              { href: "#brands", label: "Authorized Brands" },
              { href: "#about", label: "Why Choose Us" },
              { href: "#contact", label: "Contact & Location" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-md font-label text-label-lg text-on-surface hover:bg-surface-tinted"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 mt-1 border-t border-outline-variant flex items-center justify-between gap-3">
              <Link
                href="/admin/login"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 font-label text-label-md text-text-secondary hover:text-primary"
              >
                Admin Login
              </Link>
              <a
                href="tel:03002324203"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-on-primary font-label text-label-md tabular-nums"
              >
                <Phone className="w-4 h-4" />
                0300-2324203
              </a>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {/* Agriculture Hero Section with HD Wheat Field Photography */}
        <section id="home" className="relative overflow-hidden bg-[#0F2C3F]">
          <Image
            src="/images/hero-wheat-field.jpg"
            alt="Lush green wheat crop field in Muzaffargarh, Punjab, Pakistan"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B2232]/95 via-[#0F2C3F]/85 to-[#15803D]/55"
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-22 lg:py-26">
            <div className="max-w-3xl flex flex-col items-start gap-5">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 text-primary font-label text-label-md shadow-sm">
                <BadgeCheck className="w-4 h-4 text-accent" aria-hidden="true" />
                <span>Authorized Dealer • FFC • Engro • Fatima</span>
              </span>

              <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-white text-balance">
                Quality Fertilizers, Pesticides &amp; Seeds for Better Harvests
              </h1>

              <p className="font-body text-body-lg text-slate-100/90 max-w-2xl">
                Trusted agricultural input supply from Kalar Wali, Tehsil Jatoi to farmers,
                progressive estates, and industrial power plants across District Muzaffargarh.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2 w-full sm:w-auto">
                <a
                  href="#products"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-md bg-accent text-on-accent font-label text-label-lg shadow-md hover:bg-[#126b33] transition-colors w-full sm:w-auto"
                >
                  <span>Browse Products</span>
                  <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={() => openGeneralQuote()}
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-md border border-white/40 bg-white/10 backdrop-blur-xs text-white font-label text-label-lg hover:bg-white/20 transition-colors cursor-pointer w-full sm:w-auto"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Request Bulk Quote</span>
                </button>
              </div>

              {/* Clean Trust Highlights Bar */}
              <div className="mt-4 pt-5 border-t border-white/15 grid grid-cols-3 gap-4 sm:gap-8 w-full max-w-xl text-white/90">
                <div>
                  <p className="font-headline text-title-md sm:text-title-lg text-white">100%</p>
                  <p className="font-body text-[11.5px] sm:text-body-sm text-slate-200">
                    Factory-Sealed Stock
                  </p>
                </div>
                <div>
                  <p className="font-headline text-title-md sm:text-title-lg text-white">FBR</p>
                  <p className="font-body text-[11.5px] sm:text-body-sm text-slate-200">
                    NTN / STRN Invoicing
                  </p>
                </div>
                <div>
                  <p className="font-headline text-title-md sm:text-title-lg text-white">
                    Same-Day
                  </p>
                  <p className="font-body text-[11.5px] sm:text-body-sm text-slate-200">
                    Jatoi &amp; MZG Dispatch
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Brand Strip: FFC, Engro, Fatima */}
        <section id="brands" className="bg-surface border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-2.5 text-on-surface">
              <Award className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
              <span className="font-label text-label-lg text-center md:text-left">
                Authorized Dealer of Pakistan&apos;s Leading Agri-Brands
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full md:w-auto">
              {FEATURED_BRANDS.map((brand) => {
                const active = brandFilter === brand.id;
                return (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => handleBrandClick(brand.id)}
                    aria-pressed={active}
                    className={cn(
                      "px-4 sm:px-6 py-3 rounded-md border flex items-center justify-center gap-2 transition-colors cursor-pointer",
                      active
                        ? "bg-primary-container border-primary"
                        : "bg-surface border-outline-variant hover:bg-surface-tinted"
                    )}
                  >
                    <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", brand.dot)} />
                    <span className={cn("font-title text-title-md tracking-tight", brand.text)}>
                      {brand.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Compact Editorial Category Strip with Real HD Imagery */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            {[
              {
                category: "fertilizer" as const,
                title: "Fertilizers",
                subtitle: "Urea, Sarsabz NP, CAN, Zarkhez & SOP",
                count: categoryCounts.fertilizer,
                image: "/images/products/sarsabz-np-50kg.jpg",
                badgeBg: "bg-accent-container text-accent",
              },
              {
                category: "pesticide" as const,
                title: "Pesticides",
                subtitle: "Fertera Granular & Crop Protection",
                count: categoryCounts.pesticide,
                image: "/images/products/fertera-fmc.jpg",
                badgeBg: "bg-warning-container text-warning",
              },
              {
                category: "seed" as const,
                title: "Certified Seeds",
                subtitle: "Wheat, Cotton & Maize Varieties",
                count: categoryCounts.seed,
                image: "/images/hero-wheat-field.jpg",
                badgeBg: "bg-primary-container text-primary",
              },
            ].map(({ category, title, subtitle, count, image, badgeBg }) => {
              const active = categoryFilter === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleCategoryCardClick(category)}
                  className={cn(
                    "group text-left bg-surface rounded-xl border p-3.5 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] flex items-center gap-4 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer",
                    active
                      ? "border-primary ring-1 ring-primary/20"
                      : "border-outline-variant hover:border-primary/35"
                  )}
                >
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-[#F8FAFC] border border-outline-variant/70 shrink-0">
                    <Image
                      src={image}
                      alt={title}
                      fill
                      sizes="80px"
                      className="object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-title text-title-md text-on-surface truncate">
                        {title}
                      </h2>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full font-label text-[10.5px] tabular-nums shrink-0",
                          badgeBg
                        )}
                      >
                        {count > 0
                          ? `${count} ${count === 1 ? "Item" : "Items"}`
                          : "On Order"}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-text-secondary line-clamp-1">
                      {subtitle}
                    </p>
                    <span className="inline-flex items-center gap-1 font-label text-[12px] text-primary group-hover:text-accent mt-0.5 transition-colors">
                      <span>Explore</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Product Catalog Section */}
        <section
          id="products"
          className="bg-surface-tinted border-y border-outline-variant py-12 sm:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
              <div>
                <h2 className="font-headline text-headline-md sm:text-headline-lg text-on-surface">
                  Product Catalog
                </h2>
                <p className="font-body text-body-md text-text-secondary mt-1">
                  Current warehouse rates in PKR. Add items to your cart and submit for a formal
                  quotation or bulk delivery.
                </p>
              </div>

              <div className="w-full lg:w-80">
                <label className="relative block">
                  <span className="sr-only">Search products</span>
                  <span
                    className="pointer-events-none absolute inset-y-0 left-0 pl-3.5 flex items-center text-text-subtle"
                    aria-hidden="true"
                  >
                    <Search className="w-4 h-4" />
                  </span>
                  <Input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Urea, Sarsabz NP, Fertera..."
                    className="pl-10"
                  />
                </label>
              </div>
            </div>

            {/* Category & Brand Filter Chips */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-8">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Filter products by category"
              >
                {CATEGORY_TABS.map((tab) => {
                  const selected = categoryFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCategoryFilter(tab.value)}
                      className={cn(
                        "px-4 py-2 rounded-full font-label text-label-md transition-colors cursor-pointer",
                        selected
                          ? "bg-primary text-on-primary"
                          : "bg-surface text-text-secondary border border-outline-variant hover:bg-surface-variant"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {availableBrands.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-label text-label-sm text-text-subtle mr-1">Brand:</span>
                  <button
                    type="button"
                    onClick={() => setBrandFilter("all")}
                    className={cn(
                      "px-3 py-1 rounded-full font-label text-label-sm transition-colors cursor-pointer",
                      brandFilter === "all"
                        ? "bg-accent text-on-accent"
                        : "bg-surface text-text-secondary border border-outline-variant hover:bg-surface-variant"
                    )}
                  >
                    All
                  </button>
                  {availableBrands.map((brand) => (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => setBrandFilter(brand)}
                      className={cn(
                        "px-3 py-1 rounded-full font-label text-label-sm transition-colors cursor-pointer",
                        brandFilter === brand
                          ? "bg-accent text-on-accent"
                          : "bg-surface text-text-secondary border border-outline-variant hover:bg-surface-variant"
                      )}
                    >
                      {brand}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="bg-surface rounded-lg border border-outline-variant p-10 text-center flex flex-col items-center gap-3">
                <Package className="w-8 h-8 text-text-subtle" aria-hidden="true" />
                <h3 className="font-title text-title-lg text-on-surface">
                  {products.length === 0
                    ? "Catalog updating — call or WhatsApp for today's rates"
                    : "No matching products found"}
                </h3>
                <p className="font-body text-body-md text-text-secondary max-w-md">
                  {products.length === 0
                    ? "Reach out directly for live market rates on Urea, Sarsabz NP, CAN, Zarkhez, SOP, Zinc, and Fertera."
                    : "Try clearing your search or switching category/brand filters."}
                </p>
                {products.length > 0 ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setCategoryFilter("all");
                      setBrandFilter("all");
                    }}
                  >
                    Reset Filters
                  </Button>
                ) : (
                  <Button variant="accent" onClick={() => openGeneralQuote()}>
                    Request a Custom Quote
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 items-stretch">
                {filteredProducts.map((product) => {
                  const CategoryIcon = getCategoryIcon(product.category);
                  const cartItem = cart.find((b) => b.product_id === product.id);
                  return (
                    <article
                      key={product.id}
                      className="group bg-surface rounded-xl border border-outline-variant overflow-hidden shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] hover:border-primary/25 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5"
                    >
                      <div className="flex flex-col">
                        {/* HD Product Packshot Image with Floating Badges */}
                        <div className="relative bg-[#F8FAFC] border-b border-outline-variant/70 overflow-hidden aspect-square flex items-center justify-center">
                          {product.image_url ? (
                            <Image
                              src={product.image_url}
                              alt={product.name}
                              fill
                              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                              className="object-cover group-hover:scale-[1.04] transition-transform duration-300"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-1.5 text-text-subtle">
                              <CategoryIcon className="w-10 h-10 text-primary/40" />
                              <span className="font-label text-label-sm uppercase tracking-wider text-text-subtle">
                                {product.brand || product.category}
                              </span>
                            </div>
                          )}

                          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                            <Badge variant="primary-soft" className="bg-white/95 shadow-2xs">
                              {product.brand || product.category}
                            </Badge>
                            <Badge
                              variant={product.in_stock ? "success" : "danger"}
                              dot
                              className="bg-white/95 shadow-2xs"
                            >
                              {product.in_stock ? "In Stock" : "Out of Stock"}
                            </Badge>
                          </div>
                        </div>

                        <div className="p-4 pb-3 flex flex-col gap-1">
                          <h3 className="font-title text-title-md text-on-surface leading-snug line-clamp-2">
                            {product.name}
                          </h3>
                          <p className="font-body text-body-sm text-text-secondary tabular-nums">
                            {product.packing
                              ? product.packing
                              : `Unit: ${product.uom}`}
                          </p>
                        </div>
                      </div>

                      {/* Real E-Commerce Price & Live Cart Quantity Controls */}
                      <footer className="px-4 pb-4 pt-3 border-t border-outline-variant/70 flex flex-col gap-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-headline text-[18px] font-bold text-primary tabular-nums">
                            {formatPKR(product.price)}
                          </span>
                          <span className="font-body text-body-sm text-text-subtle">
                            per {product.uom}
                          </span>
                        </div>

                        {cartItem ? (
                          <div className="flex items-center gap-2">
                            <div className="flex items-center justify-between flex-1 h-9 rounded-md border border-accent/40 bg-accent-container/40 px-1">
                              <button
                                type="button"
                                onClick={() => updateProductCartQty(product.id, -1)}
                                aria-label={`Decrease quantity of ${product.name}`}
                                className="w-7 h-7 rounded bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-variant cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-label text-label-md text-on-surface tabular-nums px-1.5">
                                {cartItem.qty} {product.uom}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateProductCartQty(product.id, 1)}
                                aria-label={`Increase quantity of ${product.name}`}
                                className="w-7 h-7 rounded bg-accent text-on-accent flex items-center justify-center hover:bg-[#126b33] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setQuoteSubmitted(false);
                                setQuoteDrawerOpen(true);
                              }}
                            >
                              Cart
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="accent"
                            size="sm"
                            disabled={!product.in_stock}
                            className="w-full"
                            onClick={() => addToCart(product, false)}
                          >
                            <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{product.in_stock ? "Add to Cart" : "Out of Stock"}</span>
                          </Button>
                        )}
                      </footer>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Why Choose Us */}
        <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="font-headline text-headline-md sm:text-headline-lg text-on-surface">
              Why Choose Rehman Agro Traders
            </h2>
            <p className="font-body text-body-md text-text-secondary mt-2">
              Led by Muhammad Yasir Arfat in Kalar Wali, we combine authorized manufacturer
              sourcing with compliant corporate billing.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 items-stretch">
            {[
              {
                title: "100% Genuine Products",
                desc: "Factory-sealed bags and packs sourced directly from FFC, Engro, Fatima Group, and FMC.",
                bg: "bg-accent-container text-on-accent-container",
                Icon: ShieldCheck,
              },
              {
                title: "Bulk & Company Supply",
                desc: "Contracted supply capacity for thermal power plants, corporate farms, and agricultural estates.",
                bg: "bg-primary-container text-on-primary-container",
                Icon: Building2,
              },
              {
                title: "FBR-Registered Invoices",
                desc: "Official tax invoices with NTN (7310235) and STRN ready for corporate procurement audits.",
                bg: "bg-primary-container text-on-primary-container",
                Icon: Receipt,
              },
              {
                title: "Timely Local Delivery",
                desc: "Reliable loading and dispatch across Kalar Wali, Tehsil Jatoi, and District Muzaffargarh.",
                bg: "bg-accent-container text-on-accent-container",
                Icon: Truck,
              },
            ].map(({ title, desc, bg, Icon }) => (
              <article
                key={title}
                className="bg-surface rounded-lg border border-outline-variant p-6 shadow-[var(--shadow-card)] flex flex-col gap-3"
              >
                <div className={cn("w-11 h-11 rounded-md flex items-center justify-center", bg)}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-title text-title-lg text-on-surface">{title}</h3>
                <p className="font-body text-body-md text-text-secondary">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Bulk / Corporate Supply Banner */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 sm:pb-16">
          <div className="rounded-lg bg-primary text-on-primary p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-[var(--shadow-card)]">
            <div className="max-w-2xl flex flex-col gap-3">
              <span className="inline-flex items-center gap-2 text-accent-container font-label text-label-md">
                <Factory className="w-4 h-4" aria-hidden="true" />
                Corporate &amp; Institutional Procurement
              </span>
              <h2 className="font-headline text-headline-md sm:text-headline-lg text-on-primary">
                Supplying power plants and companies
              </h2>
              <p className="font-body text-body-md text-on-primary/85">
                Need scheduled truckloads, competitive tender rates, and FBR-compliant NTN/STRN
                invoicing? Request a formal quotation within hours.
              </p>
            </div>
            <Button
              type="button"
              variant="accent"
              size="lg"
              className="shrink-0 w-full sm:w-auto"
              onClick={() =>
                openGeneralQuote("Corporate / Power Plant Bulk Supply Quotation Request")
              }
            >
              <span>Get a Bulk Quote</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </section>

        {/* Contact Section */}
        <section id="contact" className="bg-surface border-t border-outline-variant py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-6">
              <div>
                <h2 className="font-headline text-headline-md sm:text-headline-lg text-on-surface">
                  Visit or Contact Us
                </h2>
                <p className="font-body text-body-md text-text-secondary mt-2">
                  Speak directly with Muhammad Yasir Arfat for daily rates, bulk availability, and
                  delivery schedules.
                </p>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-3.5 p-4 rounded-md bg-surface-tinted border border-outline-variant">
                  <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-label text-label-md text-on-surface">
                      Shop &amp; Warehouse Address
                    </p>
                    <p className="font-body text-body-md text-text-secondary">
                      Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Punjab, Pakistan
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3.5 p-4 rounded-md bg-surface-tinted border border-outline-variant">
                    <Phone className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-label text-label-md text-on-surface">Phone</p>
                      <a
                        href="tel:03002324203"
                        className="font-label text-label-lg text-primary tabular-nums hover:underline"
                      >
                        0300-2324203
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-4 rounded-md bg-surface-tinted border border-outline-variant">
                    <Mail className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-label text-label-md text-on-surface">Email</p>
                      <a
                        href="mailto:yasirarfat0448@gmail.com"
                        className="font-body text-body-md text-text-secondary hover:text-primary break-all"
                      >
                        yasirarfat0448@gmail.com
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <a
                  href={waDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-accent text-on-accent font-label text-label-lg hover:opacity-90 transition-colors w-full sm:w-auto"
                >
                  <MessageCircle className="w-5 h-5" aria-hidden="true" />
                  <span>Chat on WhatsApp</span>
                </a>
                <a
                  href="tel:03002324203"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-surface text-primary border border-outline-variant font-label text-label-lg hover:bg-primary-container transition-colors tabular-nums w-full sm:w-auto"
                >
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                  <span>Call 0300-2324203</span>
                </a>
              </div>
            </div>

            {/* Warehouse Location Card */}
            <div className="lg:col-span-6 rounded-lg bg-surface-tinted border border-outline-variant p-6 flex flex-col justify-between min-h-[300px]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <Navigation className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-title text-title-md text-on-surface">
                      Kalar Wali, Tehsil Jatoi
                    </p>
                    <p className="font-body text-body-sm text-text-secondary">
                      District Muzaffargarh
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-surface border border-outline-variant text-primary font-label text-label-sm shrink-0">
                  Warehouse Location
                </span>
              </div>

              <div className="my-6 flex-1 rounded-md bg-surface border border-outline-variant flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="w-12 h-12 rounded-full bg-accent-container text-accent flex items-center justify-center">
                  <MapPinned className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-title text-title-md text-on-surface">Rehman Agro Traders</p>
                  <p className="font-body text-body-sm text-text-secondary mt-1">
                    Main Kalar Wali Road, Tehsil Jatoi, District Muzaffargarh, Punjab
                  </p>
                </div>
                <a
                  href="https://maps.google.com/?q=Kalar+Wali+Tehsil+Jatoi+Muzaffargarh+Pakistan"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:underline"
                >
                  Open in Google Maps
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-text-secondary">
                <span className="font-body text-body-sm">Open Mon–Sat • 8:00 AM – 7:00 PM</span>
                <span className="font-label text-label-md text-primary">
                  Owner: Muhammad Yasir Arfat
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-primary text-on-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="flex flex-col gap-3">
            <span className="font-headline text-headline-sm tracking-tight">
              REHMAN AGRO TRADERS
            </span>
            <p className="font-body text-body-sm text-on-primary/80">
              Deals in Fertilizers, Pesticides and all kinds of Seeds. Authorized dealer of FFC,
              Engro, and Fatima Group.
            </p>
            <p className="font-label text-label-sm text-accent-container tabular-nums">
              NTN: 7310235
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="font-label text-label-lg text-on-primary">Quick Links</h3>
            <div className="flex flex-col gap-1.5">
              <a href="#home" className="font-body text-body-sm text-on-primary/80 hover:text-on-primary">
                Home
              </a>
              <a href="#products" className="font-body text-body-sm text-on-primary/80 hover:text-on-primary">
                Product Catalog
              </a>
              <a href="#brands" className="font-body text-body-sm text-on-primary/80 hover:text-on-primary">
                Authorized Brands
              </a>
              <a href="#contact" className="font-body text-body-sm text-on-primary/80 hover:text-on-primary">
                Contact &amp; Location
              </a>
              <Link href="/admin/login" className="font-body text-body-sm text-on-primary/80 hover:text-on-primary">
                Admin Portal Login
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="font-label text-label-lg text-on-primary">Contact Details</h3>
            <p className="font-body text-body-sm text-on-primary/80">
              Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Punjab, Pakistan
            </p>
            <p className="font-body text-body-sm text-on-primary/80 tabular-nums">
              Phone: 0300-2324203
            </p>
            <p className="font-body text-body-sm text-on-primary/80">
              Owner: Muhammad Yasir Arfat
            </p>
          </div>
        </div>

        <div className="border-t border-on-primary/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-on-primary/70 text-body-sm">
            <span>© {new Date().getFullYear()} Rehman Agro Traders. All rights reserved.</span>
            <span>FBR-Registered Agricultural Inputs Dealer</span>
          </div>
        </div>
      </footer>

      {/* Floating Cart Bar with Live Item Count & PKR Subtotal */}
      {totalCartQty > 0 && !quoteDrawerOpen && (
        <div className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:w-auto z-40">
          <button
            type="button"
            onClick={() => {
              setQuoteSubmitted(false);
              setQuoteDrawerOpen(true);
            }}
            className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-center gap-4 px-5 py-3.5 rounded-full bg-accent text-on-accent font-label text-label-lg shadow-xl hover:opacity-95 transition-opacity cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingCart className="w-5 h-5" />
              <span className="tabular-nums">
                {totalCartQty} {totalCartQty === 1 ? "Item" : "Items"} •{" "}
                {formatPKR(cartTotals.sub_total)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 underline">
              Checkout / Quote
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      {/* Shopping Cart & Quote Request Slide-Over Drawer */}
      <Dialog open={quoteDrawerOpen} onOpenChange={setQuoteDrawerOpen}>
        <DialogContent variant="drawer" className="justify-between gap-5">
          <div className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle>Your Cart &amp; Quotation Request</DialogTitle>
              <DialogDescription>
                Review your selected agricultural inputs and submit your contact details for an
                official PKR quotation and dispatch confirmation.
              </DialogDescription>
            </DialogHeader>

            {quoteSubmitted ? (
              <div className="py-6 flex flex-col items-center text-center gap-4">
                <div className="w-14 h-14 rounded-full bg-accent-container text-accent flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    Request Submitted Successfully!
                  </h3>
                  <p className="font-body text-body-md text-text-secondary">
                    Thank you! Rehman Agro Traders has received your order / quotation request and
                    will contact you shortly.
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 w-full pt-2">
                  <a
                    href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                      lastSubmittedSummary
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-accent text-on-accent font-label text-label-lg hover:opacity-90"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Also Send Order on WhatsApp
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setQuoteSubmitted(false);
                      setQuoteDrawerOpen(false);
                    }}
                  >
                    Continue Browsing
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {/* Cart Items List */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-on-surface">
                      Cart Items ({totalCartQty})
                    </span>
                    {cart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCart([])}
                        className="font-label text-label-sm text-danger hover:underline cursor-pointer"
                      >
                        Clear cart
                      </button>
                    )}
                  </div>

                  {cart.length === 0 ? (
                    <div className="p-4 rounded-md bg-surface-tinted border border-outline-variant text-body-sm text-text-secondary">
                      Your cart is empty — add products from the catalog or describe your bulk
                      requirement below.
                    </div>
                  ) : (
                    <div className="rounded-md border border-outline-variant overflow-hidden">
                      <div className="divide-y divide-outline-variant bg-surface max-h-56 overflow-y-auto">
                        {cart.map((item, idx) => {
                          const imgUrl = item.product_id
                            ? productImageById.get(item.product_id)
                            : null;
                          const lineTotal = (item.price ?? 0) * item.qty;
                          return (
                            <div
                              key={`${item.product_id || item.name}-${idx}`}
                              className="p-3 flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {imgUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={imgUrl}
                                    alt={item.name}
                                    className="w-11 h-11 rounded-sm object-cover border border-outline-variant bg-[#F5F7FA] shrink-0"
                                  />
                                ) : (
                                  <div className="w-11 h-11 rounded-sm bg-surface-variant flex items-center justify-center text-text-subtle shrink-0">
                                    <Package className="w-4 h-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-label text-label-md text-on-surface truncate">
                                    {item.name}
                                  </p>
                                  <p className="font-body text-body-sm text-text-secondary tabular-nums">
                                    {formatPKR(item.price ?? 0)} × {item.qty} ={" "}
                                    <strong className="text-primary">
                                      {formatPKR(lineTotal)}
                                    </strong>
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => updateCartQtyAtIndex(idx, -1)}
                                  aria-label="Decrease quantity"
                                  className="w-7 h-7 rounded bg-surface-tinted border border-outline-variant flex items-center justify-center hover:bg-surface-variant cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-7 text-center font-label text-label-md tabular-nums">
                                  {item.qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQtyAtIndex(idx, 1)}
                                  aria-label="Increase quantity"
                                  className="w-7 h-7 rounded bg-accent text-on-accent flex items-center justify-center hover:opacity-90 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeFromCart(idx)}
                                  aria-label={`Remove ${item.name}`}
                                  className="p-1 text-danger hover:bg-danger-container rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Cart Estimated Subtotal Bar */}
                      <div className="px-3.5 py-2.5 bg-surface-tinted border-t border-outline-variant flex items-center justify-between">
                        <span className="font-label text-label-md text-text-secondary">
                          Estimated Subtotal
                        </span>
                        <span className="font-headline text-title-md text-primary tabular-nums">
                          {formatPKR(cartTotals.sub_total)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Visitor Contact Form */}
                <form
                  id="storefront-quote-form"
                  onSubmit={handleSubmit(onSubmitQuote)}
                  className="flex flex-col gap-3.5"
                  noValidate
                >
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      Your Name <span className="text-danger">*</span>
                    </span>
                    <Input
                      placeholder="e.g. Muhammad Tariq"
                      disabled={isSubmitting}
                      {...register("name")}
                    />
                    {errors.name && (
                      <p className="text-body-sm text-danger">{errors.name.message}</p>
                    )}
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      Phone / WhatsApp Number <span className="text-danger">*</span>
                    </span>
                    <Input
                      type="tel"
                      placeholder="0300-0000000"
                      className="tabular-nums"
                      disabled={isSubmitting}
                      {...register("phone")}
                    />
                    {errors.phone && (
                      <p className="text-body-sm text-danger">{errors.phone.message}</p>
                    )}
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      Company / Farm Name (optional)
                    </span>
                    <Input
                      placeholder="e.g. PAKGEN Limited / Al-Raza Farms"
                      disabled={isSubmitting}
                      {...register("company")}
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      Delivery Location / Notes
                    </span>
                    <Textarea
                      rows={3}
                      placeholder="Delivery address, unloading notes, or FBR GST invoice requirement..."
                      disabled={isSubmitting}
                      {...register("message")}
                    />
                  </label>
                </form>
              </>
            )}
          </div>

          {!quoteSubmitted && (
            <div className="pt-4 border-t border-outline-variant flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuoteDrawerOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="storefront-quote-form"
                variant="accent"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Quote Request"
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
