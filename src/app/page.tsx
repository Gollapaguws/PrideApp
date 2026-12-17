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

const CITIES = [
  { name: "Berlin", slug: "berlin", img: "/landing/berlin.jpg", venues: "86 venues", tag: "Year-round nightlife" },
  { name: "São Paulo", slug: "sao-paulo", img: "/landing/sao-paulo.jpg", venues: "74 venues", tag: "Pride month giant" },
  { name: "Tokyo", slug: "tokyo", img: "/landing/tokyo.jpg", venues: "61 venues", tag: "Quiet corners & neon" },
  { name: "Bangkok", slug: "bangkok", img: "/landing/bangkok.jpg", venues: "58 venues", tag: "Rooftops & river nights" },
];

const CATEGORIES = [
  { slug: "", label: "Any category" },
  { slug: "events-entertainment", label: "Nightlife & events" },
  { slug: "accommodation", label: "Stays" },
  { slug: "food-drink", label: "Food & drink" },
  { slug: "health-wellness", label: "Health & care" },
  { slug: "safety-legal", label: "Safety & legal" },
  { slug: "connect-dating", label: "Community" },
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
      {/* 1. Sticky header */}
      <header className="lp-head">
        <div className="lp-wrap lp-nav">
          <Link href="/" className="lp-brand" aria-label="PrideApp.Site home">
            <Image src="/logo-mark.png" alt="" width={28} height={40} priority />
            <span>
              Pride<span className="lp-brand-dot">App.Site</span>
            </span>
          </Link>
          <nav className="lp-links" aria-label="Main">
            <Link href="#cities">Explore Cities</Link>
            <Link href="#events">Events</Link>
            <Link href="#safe-spaces">Safe Spaces</Link>
            <Link href="#worldpride">WorldPride 2028</Link>
            <Link href="#venues">For Venues</Link>
          </nav>
          <Link href="#app" className="lp-btn lp-btn--magenta lp-nav-cta">
            Get the App
          </Link>
        </div>
      </header>

      {/* 2. Hero */}
      <section className="lp-hero">
        <div className="lp-hero-bg">
          <Image
            src="/landing/hero-cape-town.jpg"
            alt="Friends laughing at a Cape Town street party at dusk with Table Mountain behind"
            fill
            priority
            sizes="100vw"
          />
        </div>
        <div className="lp-wrap lp-hero-inner">
          <span className="lp-eyebrow">
            <span className="lp-dot" aria-hidden="true" />
            Cape Town · WorldPride 2028
          </span>
          <h1>
            Every city. Every story. <em>Every pride.</em>
          </h1>
          <p className="lp-hero-sub">
            Find the bars, stays, clinics and people that welcome you as you are — in Cape Town
            for WorldPride 2028, and in the cities you love all year round.
          </p>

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
            <button type="submit" className="lp-btn lp-btn--magenta lp-search-submit">
              Search
            </button>
          </form>

          <div className="lp-chips">
            <span className="lp-chips-label">Jump to:</span>
            {["Cape Town", "Berlin", "São Paulo", "Tokyo", "Bangkok"].map((city) => (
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

      {/* 3. City grid */}
      <section className="lp-sec lp-sec--chalk" id="cities">
        <div className="lp-wrap">
          <div className="lp-sec-head">
            <div>
              <p className="lp-kicker">Where to next</p>
              <h2>Five cities on the Pride trail.</h2>
              <div className="lp-hr" aria-hidden="true" />
              <p className="lp-lead">
                Start in Cape Town, then follow the trail to the cities our community calls home.
              </p>
            </div>
            <Link href="/directory" className="lp-link-arrow">
              Explore all cities →
            </Link>
          </div>

          <div className="lp-cities">
            <Link href="/directory" className="lp-city lp-city--feature">
              <Image
                src="/landing/cape-town.jpg"
                alt="Colourful Bo-Kaap street in Cape Town with Table Mountain behind"
                fill
                sizes="(max-width: 920px) 100vw, 40vw"
              />
              <div className="lp-city-body">
                <div>
                  <p className="lp-city-label">Launch city · WorldPride 2028</p>
                  <h3>Cape Town</h3>
                  <div className="lp-city-meta">
                    <span className="lp-city-count">132 venues</span>
                    <span>48 events this season</span>
                  </div>
                </div>
                <span className="lp-city-go" aria-hidden="true">
                  →
                </span>
              </div>
            </Link>

            {CITIES.map((city) => (
              <Link key={city.slug} href={`/directory?q=${encodeURIComponent(city.name)}`} className="lp-city">
                <Image
                  src={city.img}
                  alt={`${city.name} at night`}
                  fill
                  sizes="(max-width: 600px) 100vw, (max-width: 920px) 50vw, 30vw"
                />
                <div className="lp-city-body">
                  <div>
                    <p className="lp-city-label">{city.tag}</p>
                    <h3>{city.name}</h3>
                    <div className="lp-city-meta">
                      <span className="lp-city-count">{city.venues}</span>
                    </div>
                  </div>
                  <span className="lp-city-go" aria-hidden="true">
                    →
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <p className="lp-note">Early venue counts from the pilot sample. Final numbers are checked before launch.</p>
        </div>
      </section>

      {/* 4. Map preview */}
      <section className="lp-sec lp-sec--dark" id="safe-spaces">
        <div className="lp-wrap">
          <div className="lp-sec-head">
            <div>
              <p className="lp-kicker">Safe spaces</p>
              <h2>Know it is safe before you walk in.</h2>
              <div className="lp-hr" aria-hidden="true" />
              <p className="lp-lead">
                Every space carries a label checked by our team. A label is earned, never bought.
              </p>
            </div>
          </div>
          <MapPreview />
        </div>
      </section>

      {/* 5. Events calendar */}
      <section className="lp-sec lp-sec--chalk" id="events">
        <span id="worldpride" style={{ display: "block", scrollMarginTop: "90px" }} aria-hidden="true" />
        <div className="lp-wrap">
          <div className="lp-sec-head">
            <div>
              <p className="lp-kicker">Events &amp; Pride calendar · WorldPride 2028</p>
              <h2>Something happening every night.</h2>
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

      {/* 6. Mobile app showcase */}
      <section className="lp-sec lp-sec--dark" id="app">
        <div className="lp-wrap lp-app-grid">
          <div>
            <p className="lp-kicker">In your pocket</p>
            <h2>The whole city, one tap away.</h2>
            <div className="lp-hr" aria-hidden="true" />
            <ul className="lp-app-list">
              <li>Find verified safe spaces near you, day or night.</li>
              <li>Save events to your trip and get a reminder before doors open.</li>
              <li>Emergency numbers are always free and never behind a paywall.</li>
              <li>Your data is never sold. No ads, no tracking for profit.</li>
            </ul>

            <div className="lp-stores" aria-label="Store availability">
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

            <div className="lp-qr-card">
              <Image src="/landing/qr.png" alt="QR code that opens prideapp.site" width={106} height={106} />
              <div>
                <strong>Scan to open the pilot.</strong>
                <p>
                  The web app works right now at <em>prideapp.site</em>. Native apps follow for
                  WorldPride 2028.
                </p>
              </div>
            </div>
          </div>

          <div className="lp-phone-wrap">
            <div className="lp-phone" aria-hidden="true">
              <div className="lp-screen">
                <div className="lp-notch" />
                <div className="lp-screen-top">
                  <Image src="/logo-mark.png" alt="" width={22} height={31} />
                  <span>PrideApp.Site</span>
                </div>
                <div className="lp-mini-search">Search Cape Town…</div>
                <div className="lp-mini-map">
                  <Image src="/logo-mark.png" alt="" width={18} height={26} />
                </div>
                <div className="lp-mini-card">
                  <div className="lp-mini-row">
                    <strong>Zer021 Social Club</strong>
                    <span className="lp-badge lp-badge--verified" style={{ fontSize: "9px", padding: "3px 7px" }}>
                      Verified Safe
                    </span>
                  </div>
                  <small>De Waterkant · Open now</small>
                </div>
                <div className="lp-mini-card">
                  <div className="lp-mini-row">
                    <strong>Drag brunch</strong>
                    <span className="lp-badge lp-badge--soft" style={{ fontSize: "9px", padding: "3px 7px" }}>
                      Saved
                    </span>
                  </div>
                  <small>7 Feb · De Waterkant</small>
                </div>
                <div className="lp-mini-card">
                  <div className="lp-mini-row">
                    <strong>Emergency help</strong>
                    <span style={{ color: "#ff9bbb", fontWeight: 700, fontSize: "11px" }}>Always free</span>
                  </div>
                  <small>One tap to a helpline</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Partners strip */}
      <section className="lp-sec lp-sec--chalk" id="venues">
        <div className="lp-wrap lp-partners">
          <div>
            <p className="lp-kicker">Founding Partners &amp; Venues</p>
            <h2>Open your doors to the world.</h2>
            <div className="lp-hr" aria-hidden="true" />
            <p className="lp-lead">
              Founding venues, hotels, clinics and community groups help shape the pilot. Free
              listings for NGOs and essential care. No sponsor can buy a trust label.
            </p>
            <div style={{ marginTop: "26px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
              <Link href="/directory/submit" className="lp-btn lp-btn--magenta">
                List Your Venue
              </Link>
              <Link href="/directory" className="lp-btn lp-btn--outline-ink">
                See who is listed
              </Link>
            </div>
          </div>
          <div>
            <div className="lp-partner-grid">
              {[
                ["Hotels & stays", "Founding slots open"],
                ["Bars & clubs", "Founding slots open"],
                ["Tour operators", "Founding slots open"],
                ["Health clinics", "Free NGO listing"],
                ["Community NGOs", "Free NGO listing"],
                ["Travel partners", "Founding slots open"],
              ].map(([title, note]) => (
                <div key={title} className="lp-partner-slot">
                  {title}
                  <small>{note}</small>
                </div>
              ))}
            </div>
            <p className="lp-note">
              Partner names are shown only with permission. Sample layout for the proposal deck.
            </p>
          </div>
        </div>
      </section>

      {/* 8. Footer */}
      <footer className="lp-foot">
        <div className="lp-wrap">
          <div className="lp-foot-grid">
            <div>
              <Link href="/" className="lp-foot-brand">
                <Image src="/logo-mark.png" alt="" width={23} height={32} />
                <span>
                  Pride<span className="lp-brand-dot">App.Site</span>
                </span>
              </Link>
              <p>
                A global LGBTQ+ travel, nightlife, events and safe-spaces platform launching from
                Cape Town for WorldPride 2028.
              </p>
            </div>
            <div>
              <h5>Explore</h5>
              <ul>
                <li><Link href="/directory">Directory</Link></li>
                <li><Link href="/events">Events</Link></li>
                <li><Link href="/rooms">Rooms</Link></li>
                <li><Link href="/groups">Groups</Link></li>
                <li><Link href="/guides">Guides</Link></li>
              </ul>
            </div>
            <div>
              <h5>Trust &amp; safety</h5>
              <ul>
                <li><Link href="/sos">Emergency help</Link></li>
                <li><Link href="/care">Care resources</Link></li>
                <li><Link href="/account">Your data &amp; consent</Link></li>
                <li><Link href="#safe-spaces">Verified safe spaces</Link></li>
              </ul>
            </div>
            <div>
              <h5>Get involved</h5>
              <ul>
                <li><Link href="/directory/submit">List your venue</Link></li>
                <li><Link href="/events/submit">Suggest an event</Link></li>
                <li><Link href="/signin">Sign in</Link></li>
                <li><Link href="#app">Get the app</Link></li>
              </ul>
            </div>
          </div>
          <div className="lp-foot-bottom">
            <span>
              Discussion proposal. Not a live or officially endorsed service. Prices and figures are
              illustrative.
            </span>
            <span>© 2026 PrideApp.Site · Cape Town, South Africa</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
