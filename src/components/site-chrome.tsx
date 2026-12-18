import Image from "next/image";
import Link from "next/link";
import { connectEnabled } from "@/lib/connect";
import { POLICIES, policyPublished } from "@/lib/policy";

/** Shared header for every page, styled like the front page. */
export function SiteHeader() {
  const connectOn = connectEnabled();

  return (
    <header className="lp-head">
      <div className="lp-wrap lp-nav">
        <Link href="/" className="lp-brand" aria-label="PrideApp.Site home">
          <Image src="/logo-mark.png" alt="" width={28} height={40} priority />
          <span>
            Pride<span className="lp-brand-dot">App.Site</span>
          </span>
        </Link>
        <nav className="lp-links" aria-label="Main">
          <Link href="/#cities">Explore Cities</Link>
          <Link href="/directory">Directory</Link>
          <Link href="/events">Events</Link>
          <Link href="/rooms">Rooms</Link>
          <Link href="/guides">Guides</Link>
          <Link href="/care">Care</Link>
          <Link href="/sos">SOS</Link>
          {connectOn ? (
            <Link href="/connect" className="lp-link-gate">
              Adults Only
            </Link>
          ) : null}
        </nav>
        <Link href="/#app" className="lp-btn lp-btn--magenta lp-nav-cta">
          Get the App
        </Link>
      </div>
      <nav className="lp-mobile-nav" aria-label="Main, mobile">
        <Link href="/directory">Directory</Link>
        <Link href="/events">Events</Link>
        <Link href="/rooms">Rooms</Link>
        <Link href="/guides">Guides</Link>
        <Link href="/care">Care</Link>
        <Link href="/sos">SOS</Link>
        {connectOn ? (
          <Link href="/connect" className="lp-link-gate">
            Adults Only
          </Link>
        ) : null}
        <Link href="/signin">Sign in</Link>
      </nav>
    </header>
  );
}

/** Shared footer for every page, matching the front page. */
export function SiteFooter() {
  return (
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
              <li>
                <Link href="/directory">Directory</Link>
              </li>
              <li>
                <Link href="/events">Events</Link>
              </li>
              <li>
                <Link href="/rooms">Rooms</Link>
              </li>
              <li>
                <Link href="/groups">Groups</Link>
              </li>
              <li>
                <Link href="/guides">Guides</Link>
              </li>
            </ul>
          </div>
          <div>
            <h5>Trust &amp; safety</h5>
            <ul>
              <li>
                <Link href="/sos">Emergency help</Link>
              </li>
              <li>
                <Link href="/care">Care resources</Link>
              </li>
              <li>
                <Link href="/account">Your data &amp; consent</Link>
              </li>
              <li>
                <Link href="/#safe-spaces">Verified safe spaces</Link>
              </li>
              <li>
                <Link href="/#plans">Plans</Link>
              </li>
              {policyPublished() ? (
                <>
                  <li>
                    <Link href="/policies">Policies</Link>
                  </li>
                  <li>
                    <Link href={POLICIES.privacy.href}>Privacy policy</Link>
                  </li>
                  <li>
                    <Link href={POLICIES.paia.href}>PAIA manual</Link>
                  </li>
                </>
              ) : null}
            </ul>
          </div>
          <div>
            <h5>Get involved</h5>
            <ul>
              <li>
                <Link href="/directory/submit">List your venue</Link>
              </li>
              <li>
                <Link href="/events/submit">Suggest an event</Link>
              </li>
              <li>
                <Link href="/signin">Sign in</Link>
              </li>
              <li>
                <Link href="/#app">Get the app</Link>
              </li>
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
  );
}
