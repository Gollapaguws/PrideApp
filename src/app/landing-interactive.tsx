"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

type Venue = {
  name: string;
  meta: string;
  category: string;
  x: number;
  y: number;
  glow?: "indigo";
};

const VENUES: Venue[] = [
  { name: "Zer021 Social Club", meta: "De Waterkant · Nightlife", category: "nightlife", x: 30, y: 34 },
  { name: "The Happy Ending", meta: "Bo-Kaap · Bar", category: "nightlife", x: 58, y: 27, glow: "indigo" },
  { name: "Atlantis Guest House", meta: "Sea Point · Stay", category: "stays", x: 20, y: 58 },
  { name: "Café Mosaic", meta: "Observatory · Café", category: "food", x: 68, y: 48 },
  { name: "Harmony Health Clinic", meta: "Woodstock · Clinic", category: "care", x: 47, y: 62, glow: "indigo" },
  { name: "Sunset Rooftop Bar", meta: "Clifton · Nightlife", category: "nightlife", x: 24, y: 22 },
  { name: "Prism City Tours", meta: "City Centre · Tours", category: "food", x: 44, y: 42 },
  { name: "The Safe Space Studio", meta: "Gardens · Community", category: "care", x: 74, y: 66 },
];

const FILTERS = [
  { id: "all", label: "All spaces" },
  { id: "nightlife", label: "Nightlife" },
  { id: "stays", label: "Stays" },
  { id: "food", label: "Food & drinks" },
  { id: "care", label: "Care" },
];

export function MapPreview() {
  const [filter, setFilter] = useState("all");
  const shown = filter === "all" ? VENUES : VENUES.filter((v) => v.category === filter);

  return (
    <div className="lp-map-grid">
      <div className="lp-map-left">
        <div className="lp-filters" role="group" aria-label="Filter spaces by category">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="lp-filter"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="lp-venues">
          {shown.map((v) => (
            <div key={v.name} className="lp-venue">
              <div>
                <h4>{v.name}</h4>
                <p>{v.meta}</p>
              </div>
              <div className="lp-venue-side">
                <span className="lp-badge lp-badge--verified">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3z" />
                    <path d="M9 12l2 2 4-4.5" />
                  </svg>
                  Verified Safe
                </span>
              </div>
            </div>
          ))}
        </div>
        <p className="lp-note">
          Sample pilot preview. Labels are checked by people and can never be bought.
        </p>
      </div>

      <div className="lp-map-stage" aria-label="Map preview of Cape Town safe spaces">
        <svg viewBox="0 0 600 480" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id="lp-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="rgba(255,255,255,0.055)" strokeWidth="1" />
            </pattern>
            <linearGradient id="lp-road" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.10)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.03)" />
            </linearGradient>
          </defs>
          <rect width="600" height="480" fill="url(#lp-grid)" />
          <path d="M-20 300 C 120 240, 200 320, 330 250 S 520 190, 640 220" fill="none" stroke="url(#lp-road)" strokeWidth="14" strokeLinecap="round" />
          <path d="M140 -20 C 180 120, 130 260, 210 500" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="10" strokeLinecap="round" />
          <path d="M400 -20 C 360 140, 450 280, 410 500" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" strokeLinecap="round" />
          <path d="M-20 120 C 130 90, 300 150, 640 90" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="6" strokeLinecap="round" />
          <text x="430" y="150" fill="rgba(255,255,255,0.28)" fontSize="11" fontWeight="700" letterSpacing="2.4">
            ATLANTIC SEABOARD
          </text>
          <text x="36" y="430" fill="rgba(255,255,255,0.28)" fontSize="11" fontWeight="700" letterSpacing="2.4">
            CAPE TOWN CBD
          </text>
        </svg>

        {VENUES.map((v) => {
          const visible = filter === "all" || v.category === filter;
          return (
            <span
              key={v.name}
              className={`lp-pin${v.glow === "indigo" ? " lp-pin--indigo" : ""}${visible ? "" : " lp-pin--muted"}`}
              style={{ left: `${v.x}%`, top: `${v.y}%` }}
              title={v.name}
            >
              <Image src="/logo-mark.png" alt="" width={20} height={14} />
              {visible && filter !== "all" ? <span className="lp-pin-label">{v.name}</span> : null}
            </span>
          );
        })}

        <div className="lp-map-caption">
          <span>
            <strong style={{ color: "#fff" }}>Cape Town</strong> · {shown.length} safe spaces in view
          </span>
          <Link href="/directory" className="lp-link-arrow" style={{ color: "#ff9bbb" }}>
            Open the full directory →
          </Link>
        </div>
      </div>
    </div>
  );
}

export type LandingEvent = {
  slug: string;
  title: string;
  day: string;
  month: string;
  meta: string;
  tag: string;
  isSample: boolean;
};

export function EventsRow({ events }: { events: LandingEvent[] }) {
  const [saved, setSaved] = useState<Record<string, boolean>>({});

  const toggle = (slug: string) =>
    setSaved((prev) => ({ ...prev, [slug]: !prev[slug] }));

  return (
    <div className="lp-events-row">
      {events.map((event) => {
        const isSaved = Boolean(saved[event.slug]);
        return (
          <article key={event.slug} className="lp-event">
            <div className="lp-date" aria-hidden="true">
              <span>{event.month}</span>
              <strong>{event.day}</strong>
            </div>
            <div className="lp-event-body">
              <span className="lp-event-tag">
                {event.tag}
                {event.isSample ? " · Sample" : ""}
              </span>
              <h4>{event.title}</h4>
              <p className="lp-event-meta">{event.meta}</p>
              <div className="lp-event-actions">
                <Link href={`/events/${event.slug}`}>Details →</Link>
                <button
                  type="button"
                  className="lp-save"
                  aria-pressed={isSaved}
                  onClick={() => toggle(event.slug)}
                >
                  {isSaved ? "Saved to trip ✓" : "Save to Trip"}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
