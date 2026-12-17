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
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">SOS · Always free</p>
          <div className="pg-head-row">
            <div>
              <h1>Emergency help</h1>
              <p className="pg-lead">
                If a life is in danger, call <a href="tel:112">112</a> now. This app does not send help
                for you and does not track you. Need ongoing support? See the{" "}
                <Link href="/care">care resources</Link>.
              </p>
            </div>
            <div className="pg-aside">
              Works offline
              <br />
              Save this page to your home screen.
            </div>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          <section aria-labelledby="numbers">
            <h2 id="numbers" className="pg-section-title">
              Cape Town numbers
            </h2>
            <ul className="pg-grid">
              {sorted.map((contact) => (
                <li
                  key={contact.id}
                  className="pg-card pg-card--plain"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 14,
                    padding: "16px 18px",
                  }}
                >
                  <div>
                    <p className="pg-card-title" style={{ fontSize: "0.96rem", marginBottom: 2 }}>
                      {contact.label}
                    </p>
                    <p className="pg-meta" style={{ margin: 0 }}>
                      {contact.number}
                    </p>
                    <p className="pg-meta" style={{ margin: 0, fontSize: "0.74rem" }}>
                      {contact.verifiedAt && !contact.needsRecheck
                        ? `Checked on ${new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium" }).format(contact.verifiedAt)}`
                        : "Not yet checked"}
                    </p>
                  </div>
                  <a href={telHref(contact.number)} className="pg-btn pg-btn--magenta">
                    Call
                  </a>
                </li>
              ))}
            </ul>
            {sorted.length === 0 ? (
              <p className="pg-empty">No numbers loaded. Call 112 from any cellphone.</p>
            ) : null}
            {anyUnchecked ? (
              <p className="pg-notice" style={{ marginTop: 14 }}>
                These numbers come from the Western Cape Government and City of Cape Town pages. Nobody
                has phoned them to confirm. The owner must confirm them before launch.
              </p>
            ) : null}
          </section>

          <div className="pg-section">
            <SosTools
              signedIn={Boolean(user)}
              initialContacts={savedContacts.map((c) => ({ id: c.id, name: c.name, number: c.phone ?? "" }))}
            />
          </div>

          <p className="pg-note">
            Emergency help is never paywalled. The app shows no adverts here and asks for no payment.
          </p>
        </div>
      </section>
    </div>
  );
}
