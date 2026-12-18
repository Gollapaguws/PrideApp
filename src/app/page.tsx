import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { EventsRow, MapPreview, type LandingEvent } from "./landing-interactive";
import "./landing.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "PrideApp.Site — Every city. Every story. Every pride.",
  description:
    "PrideApp.Site is a global LGBTQ+ travel, nightlife, events and safe-spaces platform launching from Cape Town for WorldPride 2028. A discussion proposal, not a live or officially endorsed service.",
};

const IMG = {
  hero: "https://media.base44.com/images/public/6b249547a55033d46a33b935/55627c749d46fb8949663c65fbdf11d2_generated_7d46a52d.jpg",
  capeTown:
    "https://media.base44.com/images/public/6b249547a55033d46a33b935/ffe74c14a6f1aa8caae94b6e27a002ca_generated_fa8887d4.jpg",
  berlin:
    "https://media.base44.com/images/public/6b249547a55033d46a33b935/6c257a5d7a557e6bd8bd5961ca41482c_generated_66793161.jpg",
  saoPaulo:
    "https://media.base44.com/images/public/6b249547a55033d46a33b935/48b8e1c17f961625c8b82dd76ddae237_generated_741f8134.jpg",
  tokyo:
    "https://media.base44.com/images/public/6b249547a55033d46a33b935/3bdb5c767bdfb80735094474cb5f5843_generated_788b6cad.jpg",
};

const CITIES = [
  { n: "02", name: "Berlin", slug: "berlin", img: IMG.berlin, venues: "86 venues", tag: "Year-round nightlife", hue: false },
  { n: "03", name: "São Paulo", slug: "sao-paulo", img: IMG.saoPaulo, venues: "74 venues", tag: "Pride month giant", hue: false },
  { n: "04", name: "Tokyo", slug: "tokyo", img: IMG.tokyo, venues: "61 venues", tag: "Quiet corners & neon", hue: false },
  { n: "05", name: "Bangkok", slug: "bangkok", img: IMG.berlin, venues: "58 venues", tag: "Rooftops & river nights", hue: true },
];

const JUMP_CITIES = ["Cape Town", "Berlin", "São Paulo", "Tokyo", "Bangkok"];

const CATEGORIES = [
  { slug: "", label: "Any category" },
  { slug: "events-entertainment", label: "Nightlife & events" },
  { slug: "accommodation", label: "Stays" },
  { slug: "food-drink", label: "Food & drink" },
  { slug: "health-wellness", label: "Health & care" },
  { slug: "safety-legal", label: "Safety & legal" },
  { slug: "connect-dating", label: "Community" },
];

const PARTNER_SLOTS: Array<[string, string]> = [
  ["Hotels & stays", "Founding slots open"],
  ["Bars & clubs", "Founding slots open"],
  ["Tour operators", "Founding slots open"],
  ["Health clinics", "Free NGO listing"],
  ["Community NGOs", "Free NGO listing"],
  ["Travel partners", "Founding slots open"],
];

const FALLBACK_EVENTS: LandingEvent[] = [
  { slug: "opening-picnic", title: "Opening picnic on the lawns", day: "05", month: "Feb", meta: "Cape Town · 11:00", tag: "Community", isSample: true },
  { slug: "drag-brunch", title: "Drag brunch", day: "07", month: "Feb", meta: "De Waterkant · 12:00", tag: "Party", isSample: true },
  { slug: "queer-history-walk", title: "Queer history walk", day: "10", month: "Feb", meta: "City Centre · 10:00", tag: "Cultural", isSample: true },
  { slug: "pride-market", title: "Pride market", day: "12", month: "Feb", meta: "Green Point · 09:00", tag: "Community", isSample: true },
  { slug: "sober-social", title: "Sober social", day: "11", month: "Feb", meta: "Observatory · 18:00", tag: "Wellness", isSample: true },
];

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

async function getLandingEvents(): Promise<LandingEvent[]> {
  try {
    const rows = await prisma.event.findMany({
      where: { status: "published" },
      orderBy: { startsAt: "asc" },
      take: 8,
      select: { slug: true, title: true, startsAt: true, venue: true, venueArea: true, category: true, isSample: true },
    });
    if (rows.length === 0) return FALLBACK_EVENTS;
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      day: String(row.startsAt.getUTCDate()).padStart(2, "0"),
      month: MONTHS[row.startsAt.getUTCMonth()],
      meta: [row.venue ?? row.venueArea ?? "Cape Town", titleCase(row.category ?? "Community")].join(" · "),
      tag: titleCase(row.category ?? "Community"),
      isSample: row.isSample,
    }));
  } catch {
    return FALLBACK_EVENTS;
  }
}

export default async function HomePage() {
  const events = await getLandingEvents();

  return (
    <div className="lp">
      {/* Hero */}
      <section className="lp-hero">
        <div className="lp-hero-bg">
          <Image
            src={IMG.hero}
            alt="Crowd at a Cape Town street party at dusk with Table Mountain silhouette"
            fill
            priority
            sizes="100vw"
          />
        </div>
        <div className="lp-scrim" aria-hidden="true" />

        <div className="lp-wrap lp-hero-inner">
          <span className="lp-eyebrow lp-lab">
            <i className="lp-dot" aria-hidden="true" />
            Cape Town · WorldPride 2028
          </span>

          <h1 className="lp-cond">
            <span>
              <b>Every city.</b>
            </span>
            <span>
              <b>Every story.</b>
            </span>
            <span>
              <b>Every pride.</b>
            </span>
          </h1>

          <p className="lp-hero-sub">
            Find the bars, stays, clinics and people that welcome you as you are — in Cape Town
            for WorldPride 2028, and in the cities you love all year round.
          </p>
        </div>

        <div className="lp-hero-index lp-cond">
          <span className="lp-lab">Jump to:</span>
          {JUMP_CITIES.map((city, i) => (
            <a key={city} href="#cities">
              <i>{String(i + 1).padStart(2, "0")}</i>
              {city}
            </a>
          ))}
        </div>

        <div className="lp-hero-foot">
          <form className="lp-search" action="/directory" method="get" role="search">
            <div className="lp-search-field">
              <label htmlFor="lp-city">City</label>
              <input id="lp-city" name="q" type="search" placeholder="Cape Town or any city" autoComplete="off" />
            </div>
            <div className="lp-search-field">
              <label htmlFor="lp-dates">Dates</label>
              <input id="lp-dates" name="dates" type="text" placeholder="Any dates · Feb 2028" />
            </div>
            <div className="lp-search-field">
              <label htmlFor="lp-cat">Category</label>
              <select id="lp-cat" name="category" defaultValue="">
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="lp-btn lp-search-submit">
              Search
            </button>
          </form>

          <div className="lp-chips">
            <span className="lp-lab">Jump to:</span>
            {JUMP_CITIES.map((city) => (
              <a key={city} href="#cities" className="lp-chip">
                <i aria-hidden="true" />
                {city}
              </a>
            ))}
          </div>

          <div className="lp-trustline">
            <span>Verified by people, never bought</span>
            <span>Your data is never sold</span>
            <span>Emergency help is never paywalled</span>
          </div>
        </div>
      </section>

      {/* City strip */}
      <section className="lp-sec" id="cities">
        <div className="lp-wrap">
          <div className="lp-sec-head">
            <div>
              <p className="lp-kicker lp-lab">Where to next</p>
              <h2 className="lp-cond">Five cities on the Pride trail.</h2>
              <div className="lp-hr" aria-hidden="true" />
              <p className="lp-lead">
                Start in Cape Town, then follow the trail to the cities our community calls home.
              </p>
            </div>
            <Link href="/directory" className="lp-link-arrow">
              Explore all cities →
            </Link>
          </div>

          <div className="lp-vp">
            <div className="lp-strip">
              <Link href="/directory" className="lp-post lp-post--ft">
                <Image src={IMG.capeTown} alt="Cape Town portrait poster" fill sizes="400px" />
                <div className="lp-sc" aria-hidden="true" />
                <span className="lp-n lp-cond">01</span>
                <span className="lp-go" aria-hidden="true">
                  →
                </span>
                <div className="lp-bd">
                  <p className="lp-lab">Launch city · WorldPride 2028</p>
                  <h3 className="lp-cond">Cape Town</h3>
                  <div className="lp-m">
                    <span>132 venues</span>
                    <span>48 events this season</span>
                  </div>
                </div>
              </Link>

              {CITIES.map((city) => (
                <Link
                  key={city.slug}
                  href={`/directory?q=${encodeURIComponent(city.name)}`}
                  className="lp-post"
                  style={city.hue ? { background: "#1a0b14" } : undefined}
                >
                  <Image
                    src={city.img}
                    alt={`${city.name} at night`}
                    fill
                    sizes="320px"
                    style={city.hue ? { filter: "hue-rotate(40deg)" } : undefined}
                  />
                  <div className="lp-sc" aria-hidden="true" />
                  <span className="lp-n lp-cond">{city.n}</span>
                  <span className="lp-go" aria-hidden="true">
                    →
                  </span>
                  <div className="lp-bd">
                    <p className="lp-lab">{city.tag}</p>
                    <h3 className="lp-cond">{city.name}</h3>
                    <div className="lp-m">
                      <span>{city.venues}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
          <p className="lp-note">Early venue counts from the pilot sample. Final numbers are checked before launch.</p>
        </div>
      </section>

      {/* Safe spaces */}
      <section className="lp-sec lp-sec--chalk" id="safe-spaces">
        <div className="lp-wrap">
          <div className="lp-sec-head">
            <div>
              <p className="lp-kicker lp-lab">Safe spaces</p>
              <h2 className="lp-cond">Know it is safe before you walk in.</h2>
              <div className="lp-hr" aria-hidden="true" />
              <p className="lp-lead">
                Every space carries a label checked by our team. A label is earned, never bought.
              </p>
            </div>
          </div>
          <MapPreview />
        </div>
      </section>

      {/* Events */}
      <section className="lp-sec" id="events">
        <span id="worldpride" style={{ display: "block", scrollMarginTop: "90px" }} aria-hidden="true" />
        <div className="lp-wrap">
          <div className="lp-sec-head">
            <div>
              <p className="lp-kicker lp-lab">Events &amp; Pride calendar · WorldPride 2028</p>
              <h2 className="lp-cond">Something happening every night.</h2>
              <div className="lp-hr" aria-hidden="true" />
              <p className="lp-lead">
                Parties, marches, markets and quiet mornings. Save what you like, then plan the trip.
              </p>
            </div>
            <Link href="/events" className="lp-link-arrow">
              All events →
            </Link>
          </div>
          <EventsRow events={events} />
          <p className="lp-note">Sample events are marked in the list. Real events are added by verified organisers.</p>
        </div>
      </section>

      {/* App + partners sheet */}
      <section className="lp-sheet" id="app">
        <div className="lp-sa">
          <p className="lp-kicker lp-lab">In your pocket</p>
          <h2 className="lp-cond">The whole city, one tap away.</h2>
          <div className="lp-hr" aria-hidden="true" />

          <ul className="lp-al">
            <li>Find verified safe spaces near you, day or night.</li>
            <li>Save events to your trip and get a reminder before doors open.</li>
            <li>Emergency numbers are always free and never behind a paywall.</li>
            <li>Your data is never sold. No ads, no tracking for profit.</li>
          </ul>

          <div className="lp-st" aria-label="Store availability">
            <span className="lp-store">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16.4 12.7c0-2.2 1.8-3.2 1.9-3.3-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.7.8-3.3.8-.7 0-1.7-.8-2.9-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.8 1.1 9 .7 1.1 1.6 2.3 2.8 2.3 1.1 0 1.5-.7 2.9-.7 1.3 0 1.7.7 2.9.7 1.2 0 2-1.1 2.7-2.2.9-1.3 1.2-2.5 1.2-2.6-.1 0-2.4-.9-2.4-3.8zM14.2 5.9c.6-.8 1-1.8.9-2.9-.9.1-2 .6-2.7 1.4-.6.7-1 1.8-.9 2.8 1 .1 2-.6 2.7-1.3z" />
              </svg>
              <span>
                <small>Coming 2028</small>
                <strong>App Store</strong>
              </span>
            </span>
            <span className="lp-store">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M4 3.2v17.6c0 .5.6.8 1 .5l9.3-9.3L5 2.7c-.4-.3-1 0-1 .5zm11 6.1L6.4 2.1l10.9 6.2-.3 1zM17.5 9l2.8 1.6c.8.5.8 1.6 0 2.1L17.5 14 15 12l2.5-3zM6.4 21.9l8.6-5.2.3 1-8.9 4.2z" />
              </svg>
              <span>
                <small>Coming 2028</small>
                <strong>Google Play</strong>
              </span>
            </span>
          </div>

          <div className="lp-qr">
            <div className="lp-q">
              <Image src="/landing/qr.png" alt="QR code that opens prideapp.site" width={90} height={90} />
            </div>
            <div>
              <strong>Scan to open the pilot.</strong>
              <p>
                The web app works right now at <em>prideapp.site</em>. Native apps follow for
                WorldPride 2028.
              </p>
            </div>
          </div>

          <div className="lp-ph" aria-hidden="true">
            <div className="lp-nt" />
            <div className="lp-stp">
              <Image src="/logo-mark.png" alt="" width={14} height={20} />
              <span>PrideApp.Site</span>
            </div>
            <div className="lp-ms">Search Cape Town…</div>
            <div className="lp-mm">
              <Image src="/logo-mark.png" alt="" width={14} height={20} />
            </div>
            <div className="lp-mc">
              <div className="lp-mr">
                <strong>Zer021 Social Club</strong>
                <span className="lp-bdg">Verified Safe</span>
              </div>
              <small>De Waterkant · Open now</small>
            </div>
            <div className="lp-mc">
              <div className="lp-mr">
                <strong>Drag brunch</strong>
                <span className="lp-bdg lp-bdg--s">Saved</span>
              </div>
              <small>7 Feb · De Waterkant</small>
            </div>
            <div className="lp-mc">
              <div className="lp-mr">
                <strong>Emergency help</strong>
                <span className="lp-free">Always free</span>
              </div>
              <small>One tap to a helpline</small>
            </div>
          </div>
        </div>

        <div className="lp-sb" id="venues">
          <p className="lp-kicker lp-lab">Founding Partners &amp; Venues</p>
          <h2 className="lp-cond">Open your doors to the world.</h2>
          <div className="lp-hr" aria-hidden="true" />
          <p className="lp-lead">
            Founding venues, hotels, clinics and community groups help shape the pilot. Free
            listings for NGOs and essential care. No sponsor can buy a trust label.
          </p>
          <div className="lp-bt">
            <Link href="/directory/submit" className="lp-btn">
              List Your Venue
            </Link>
            <Link href="/directory" className="lp-btn lp-btn--outline-ink">
              See who is listed
            </Link>
          </div>
          <div className="lp-pg">
            {PARTNER_SLOTS.map(([title, note]) => (
              <div key={title} className="lp-ps">
                {title}
                <small>{note}</small>
              </div>
            ))}
          </div>
          <p className="lp-note">
            Partner names are shown only with permission. Sample layout for the proposal deck.
          </p>
        </div>
      </section>
    </div>
  );
}
