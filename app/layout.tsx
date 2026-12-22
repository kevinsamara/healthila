import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CsWidget } from "@/components/CsWidget";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppFab } from "@/components/WhatsAppFab";
import { LoginPrompt } from "@/components/LoginPrompt";
import { BundlePopupLoader } from "@/components/BundlePopupLoader";
import { StoreJsonLd } from "@/components/JsonLd";
import { Analytics } from "@/components/Analytics";
import { HideOnSaas } from "@/components/HideOnSaas";
import { InstallCatcher, InstallPrompt } from "@/components/InstallApp";
import { site } from "@/lib/site";
import { ReferralCapture } from "@/components/ReferralCapture";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Toko Buah Malang — Buah Segar, Parcel Buah & Hampers | Healthila",
    template: "%s | Healthila",
  },
  description: site.description,
  keywords: [
    "toko buah malang",
    "buah malang",
    "buah online malang",
    "delivery buah malang",
    "parcel buah malang",
    "parcel malang",
    "hampers malang",
    "hampers buah malang",
    "jus buah malang",
    "buah impor malang",
  ],
  // "./" resolves to each page's own path, so every page is its own canonical.
  alternates: { canonical: "./" },
  // Google Search Console + Facebook Business domain verification (HTML-tag). Set on Vercel.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.FACEBOOK_DOMAIN_VERIFICATION
      ? { "facebook-domain-verification": process.env.FACEBOOK_DOMAIN_VERIFICATION }
      : undefined,
  },
  // Home-screen shortcut on iPhone (app/manifest.ts covers Android).
  appleWebApp: { capable: true, title: "Healthila", statusBarStyle: "default" },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: site.name,
    url: "./",
  },
};

export const viewport: Viewport = { themeColor: "#007045" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${jakarta.variable} ${barlow.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <HideOnSaas><Header /></HideOnSaas>
        <main className="flex-1">{children}</main>
        <HideOnSaas><Footer /></HideOnSaas>
        <HideOnSaas><WhatsAppFab /></HideOnSaas>
        <HideOnSaas><CsWidget /></HideOnSaas>
        <HideOnSaas><LoginPrompt /></HideOnSaas>
        <ReferralCapture />
        <HideOnSaas><BundlePopupLoader /></HideOnSaas>
        <HideOnSaas><InstallPrompt /></HideOnSaas>
        <HideOnSaas><StoreJsonLd /></HideOnSaas>
        <InstallCatcher />
        <Analytics />
      </body>
    </html>
  );
}
