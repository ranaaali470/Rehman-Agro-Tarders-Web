import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { StorefrontClient } from "@/components/storefront/storefront-client";
import type { Product } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rehman Agro Traders — Fertilizers, Pesticides & Seeds | Muzaffargarh",
  description:
    "Authorized dealer of FFC, Engro, and Fatima fertilizers, pesticides, and quality seeds in Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Pakistan. Request farm or bulk corporate quotations.",
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  let products: Product[] = [];

  try {
    const supabase = await createClient();
    if (supabase) {
      const { data } = await supabase
        .from("products")
        .select("*")
        .eq("show_on_website", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });

      products = (data ?? []) as Product[];
    }
  } catch {
    // Gracefully render storefront even if DB is temporarily unreachable
    products = [];
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
  const whatsappNumber = (
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "923002324203"
  ).replace(/\D/g, "");

  // LocalBusiness structured data (JSON-LD) for rich SEO snippets
  const localBusinessJsonLd = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: "Rehman Agro Traders",
    description:
      "Authorized agricultural inputs dealer (FFC, Engro, Fatima) supplying fertilizers, pesticides, and certified seeds to farmers and corporate buyers across Tehsil Jatoi and District Muzaffargarh, Pakistan.",
    url: siteUrl,
    telephone: "+92-300-2324203",
    email: "yasirarfat0448@gmail.com",
    priceRange: "PKR",
    taxID: "7310235",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Kalar Wali, Tehsil Jatoi",
      addressLocality: "Muzaffargarh",
      addressRegion: "Punjab",
      addressCountry: "PK",
    },
    areaServed: ["Kalar Wali", "Tehsil Jatoi", "Muzaffargarh", "Kot Addu", "Punjab"],
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        opens: "08:00",
        closes: "19:00",
      },
    ],
    founder: {
      "@type": "Person",
      name: "Muhammad Yasir Arfat",
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Agricultural Inputs Catalog",
      itemListElement: products.slice(0, 20).map((p) => ({
        "@type": "Offer",
        priceCurrency: "PKR",
        price: Number(p.price).toFixed(2),
        availability: p.in_stock
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
        itemOffered: {
          "@type": "Product",
          name: p.name,
          brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
          category: p.category,
        },
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd) }}
      />
      <StorefrontClient products={products} whatsappNumber={whatsappNumber} />
    </>
  );
}
