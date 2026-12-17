"use client";

import { usePathname } from "next/navigation";

/**
 * The landing page at "/" brings its own header and footer. Every other page
 * keeps the app chrome (pastel header and footer).
 */
export default function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <>{children}</>;
}
