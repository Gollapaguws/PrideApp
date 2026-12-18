import type { Metadata } from "next";
import { Anton, Inter } from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import "./globals.css";
import "./landing.css";
import "./pages.css";

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PrideApp.Site — One Community. One Journey. One App.",
  description:
    "A proposal for a global LGBTQ+ travel, social, events and queer-economy app. Not a live or officially endorsed service.",
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={`antialiased ${anton.variable} ${inter.variable}`}>
        <div className="lp-spine" aria-hidden="true" />
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
