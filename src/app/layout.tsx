import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
  /\/+$/,
  ""
);

function parseSafeSiteUrl(value: string): URL {
  try {
    return new URL(value);
  } catch {
    return new URL("http://localhost:3000");
  }
}

const siteUrlObj = parseSafeSiteUrl(rawSiteUrl);
const siteUrl = siteUrlObj.origin;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#0F2C3F",
};

export const metadata: Metadata = {
  metadataBase: siteUrlObj,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Rehman Agro",
  },
  formatDetection: {
    telephone: false,
  },
  title: {
    default: "Rehman Agro Traders — Fertilizers, Pesticides & Seeds | Muzaffargarh",
    template: "%s — Rehman Agro Traders",
  },
  description:
    "Authorized dealer of FFC, Engro, and Fatima fertilizers, pesticides, and quality seeds in Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Pakistan.",
  keywords: [
    "Rehman Agro Traders",
    "Fertilizers Muzaffargarh",
    "Pesticides Jatoi",
    "Kalar Wali Agro Dealer",
    "FFC Urea",
    "Engro Zarkhez Plus",
    "Fatima Sarsabz NP",
    "Pakarab CAN",
    "Agricultural Seeds Pakistan",
  ],
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: siteUrl,
    siteName: "Rehman Agro Traders",
    title: "Rehman Agro Traders — Fertilizers, Pesticides & Seeds | Muzaffargarh",
    description:
      "Authorized FFC, Engro & Fatima agricultural inputs dealer in Kalar Wali, Tehsil Jatoi, Muzaffargarh. Request farm or bulk corporate quotations.",
    images: [
      {
        url: "/seed-assets/Header.png",
        width: 1200,
        height: 220,
        alt: "Rehman Agro Traders — Kalar Wali, Muzaffargarh",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Rehman Agro Traders — Fertilizers, Pesticides & Seeds",
    description:
      "Authorized dealer of FFC, Engro, and Fatima agricultural inputs in Kalar Wali, Tehsil Jatoi, Muzaffargarh.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} scroll-smooth`} suppressHydrationWarning>
      <body
        className="min-h-screen bg-background text-on-surface font-body antialiased"
        suppressHydrationWarning
      >
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
