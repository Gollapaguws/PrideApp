import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "GlimmerTrail — One Community. One Journey. One App.",
  description:
    "A proposal for a global LGBTQ+ travel, social, events and queer-economy app. Not a live or officially endorsed service.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="border-b border-black/10">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
            <Link href="/" className="font-semibold tracking-tight">
              GlimmerTrail
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/directory" className="underline-offset-4 hover:underline">
                Directory
              </Link>
              <Link href="/sos" className="font-medium text-red-700 underline-offset-4 hover:underline">
                SOS
              </Link>
              <Link href="/signin" className="underline-offset-4 hover:underline">
                Sign in
              </Link>
              <span className="rounded-full bg-black/5 px-3 py-1 text-xs text-black/60">Proposal</span>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 py-10 text-xs leading-relaxed text-black/50">
          Discussion proposal. Not a live or officially endorsed service. Prices, figures and
          translations are illustrative and must be re-checked before publication. The app is a
          dialler and referral tool. It does not dispatch emergency services.
        </footer>
      </body>
    </html>
  );
}
