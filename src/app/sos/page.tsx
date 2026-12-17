import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/age-gate";
import SosTools from "./sos-tools";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Emergency help | PrideApp.Site",
  description: "Cape Town emergency numbers, your location and your trusted contacts. Works offline.",
};

const ORDER = ["OTHER", "FIRE", "POLICE", "AMBULANCE", "CRISIS", "LEGAL", "CONSULAR"] as const;

function telHref(number: string) {
  return `tel:${number.replace(/[^+\d]/g, "")}`;
}

export default async function SosPage() {
  const user = await getSessionUser();
  const savedContacts = user
    ? await prisma.trustedContact.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, phone: true },
      })
    : [];

  const contacts = await prisma.sosContact.findMany({
    where: { region: "Cape Town", country: "ZA", isActive: true },
    select: { id: true, label: true, number: true, kind: true, source: true, needsRecheck: true, verifiedAt: true },
  });

  const sorted = [...contacts].sort(
    (a, b) => ORDER.indexOf(a.kind as (typeof ORDER)[number]) - ORDER.indexOf(b.kind as (typeof ORDER)[number]),
  );
  const anyUnchecked = sorted.some((c) => c.needsRecheck || !c.verifiedAt);

  return (
    <div className="wrap space-y-8 py-10">
      <header className="space-y-2">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Emergency help</h1>
        <p className="max-w-2xl muted">
          If a life is in danger, call <a className="font-semibold underline" href="tel:112">112</a> now.
          This app does not send help for you and does not track you.
        </p>
        <p className="text-xs muted">
          Save this page to your home screen. It keeps working when you have no data.
        </p>
        <p className="text-sm muted">
          Need ongoing support? See the{" "}
          <Link href="/care" className="underline">
            care resources
          </Link>
          .
        </p>
      </header>

      <section aria-labelledby="numbers" className="space-y-3">
        <h2 id="numbers" className="text-xl">
          Cape Town numbers
        </h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {sorted.map((contact) => (
            <li
              key={contact.id}
              className="flex items-center justify-between gap-3 panel p-3"
            >
              <div>
                <p className="text-sm font-medium">{contact.label}</p>
                <p className="text-xs muted">{contact.number}</p>
                <p className="text-xs faint">
                  {contact.verifiedAt && !contact.needsRecheck
                    ? `Checked on ${new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium" }).format(contact.verifiedAt)}`
                    : "Not yet checked"}
                </p>
              </div>
              <a
                href={telHref(contact.number)}
                className="btn-solid whitespace-nowrap px-4 py-2 text-sm"
              >
                Call
              </a>
            </li>
          ))}
        </ul>
        {sorted.length === 0 ? (
          <p className="panel p-4 text-sm muted">
            No numbers loaded. Call 112 from any cellphone.
          </p>
        ) : null}
        {anyUnchecked ? (
          <p className="panel border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            These numbers come from the Western Cape Government and City of Cape Town pages. Nobody
            has phoned them to confirm. The owner must confirm them before launch.
          </p>
        ) : null}
      </section>

      <SosTools
        signedIn={Boolean(user)}
        initialContacts={savedContacts.map((c) => ({ id: c.id, name: c.name, number: c.phone ?? "" }))}
      />

      <p className="max-w-2xl text-xs muted">
        Emergency help is never paywalled. The app shows no adverts here and asks for no payment.
      </p>
    </div>
  );
}
