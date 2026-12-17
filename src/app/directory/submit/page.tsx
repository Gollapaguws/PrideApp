import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import SubmitListingForm from "./submit-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Suggest a listing | PrideApp.Site",
  robots: { index: false, follow: false },
};

export default async function SubmitListingPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="wrap narrow space-y-4 py-10">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Suggest a listing</h1>
        <p className="panel p-4 text-sm">
          <Link href="/signin" className="underline">
            Sign in
          </Link>{" "}
          and confirm you are 18+ to suggest a listing for the directory.
        </p>
      </div>
    );
  }

  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { is18Plus: true } });
  if (!row?.is18Plus) {
    return (
      <div className="wrap narrow space-y-4 py-10">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Suggest a listing</h1>
        <p className="panel p-4 text-sm">
          Confirm you are 18+ before you suggest a listing.{" "}
          <Link href="/welcome" className="underline">
            Confirm 18+
          </Link>
        </p>
      </div>
    );
  }

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, name: true },
  });

  return (
    <div className="wrap narrow space-y-6 py-10">
      <nav className="text-sm muted">
        <Link href="/directory" className="underline">
          Directory
        </Link>{" "}
        / Suggest a listing
      </nav>

      <header className="space-y-2">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Suggest a listing</h1>
        <p className="muted text-sm">
          Tell us about a place, service or group that should be in the directory. A person checks
          every listing before it shows in public. A trust label is never bought. It only follows a
          passed check.
        </p>
      </header>

      <SubmitListingForm categories={categories} />
    </div>
  );
}
