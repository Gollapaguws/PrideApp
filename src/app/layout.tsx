import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import ChromeGate from "@/components/chrome-gate";
import { POLICIES, policyPublished } from "@/lib/policy";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-jakarta",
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
    <html lang="en">
      <body className={`antialiased ${jakarta.variable} ${inter.variable}`}>
        <ChromeGate>
        <header className="site-head">
          <div className="wrap">
            <nav className="flex h-[68px] items-center gap-3 text-[15px] sm:gap-7">
              <Link href="/" className="flex items-center gap-2 serif text-[22px] tracking-[0.2px]">
                <Image
                  src="/logo-mark.png"
                  alt="PrideApp.Site logo"
                  width={28}
                  height={40}
                  priority
                  className="h-9 w-auto sm:h-10"
                />
                <span>
                  Pride<span className="text-[var(--pink)]">App.Site</span>
                </span>
              </Link>
              <span className="flex-1" />
              <Link href="/directory" className="hidden text-[var(--cream-dim)] hover:text-[var(--cream)] sm:inline">
                Directory
              </Link>
              <Link href="/events" className="text-[var(--cream-dim)] hover:text-[var(--cream)]">
                Events
              </Link>
              <Link href="/rooms" className="text-[var(--cream-dim)] hover:text-[var(--cream)]">
                Rooms
              </Link>
              <Link href="/groups" className="hidden text-[var(--cream-dim)] hover:text-[var(--cream)] sm:inline">
                Groups
              </Link>
              <Link href="/guides" className="hidden text-[var(--cream-dim)] hover:text-[var(--cream)] lg:inline">
                Guides
              </Link>
              <Link href="/care" className="hidden text-[var(--cream-dim)] hover:text-[var(--cream)] lg:inline">
                Care
              </Link>
              <Link href="/account" className="hidden text-[var(--cream-dim)] hover:text-[var(--cream)] sm:inline">
                More
              </Link>
              <Link href="/#plans" className="hidden text-[var(--cream-dim)] hover:text-[var(--cream)] md:inline">
                Plans
              </Link>
              <Link
                href="/sos"
                className="text-[15px] font-bold tracking-[0.5px] text-[var(--pink)] hover:text-white"
              >
                SOS
              </Link>
              <Link href="/signin" className="btn-solid">
                Sign in
              </Link>
              <span className="hidden md:inline-flex"><span className="chip">Proposal</span></span>
            </nav>
          </div>
        </header>
        </ChromeGate>

        <main>{children}</main>

        <ChromeGate>
        <footer className="site-foot">
          <div className="wrap">
            <Link href="/" className="site-foot-brand">
              <Image src="/logo-mark.png" alt="" width={23} height={32} />
              <span>
                Pride<span className="text-[var(--pink)]">App.Site</span>
              </span>
            </Link>
            <div className="flex flex-wrap justify-between gap-5">
              <span>Discussion proposal. Not a live or officially endorsed service.</span>
              <span className="max-w-xl">
                Prices and figures are illustrative and must be re-checked before publication. The app
                is a dialler and referral tool. It does not dispatch emergency services.
              </span>
            </div>
            {policyPublished() ? (
              <div className="mt-4 flex flex-wrap gap-5">
                <Link href="/policies" className="underline">
                  Policies
                </Link>
                <Link href={POLICIES.privacy.href} className="underline">
                  Privacy policy
                </Link>
                <Link href={POLICIES.paia.href} className="underline">
                  PAIA manual
                </Link>
              </div>
            ) : null}
          </div>
        </footer>
        </ChromeGate>
      </body>
    </html>
  );
}
