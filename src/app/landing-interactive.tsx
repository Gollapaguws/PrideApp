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
  glow?: "lime";
};

const VENUES: Venue[] = [
  { name: "Zer021 Social Club", meta: "De Waterkant · Nightlife", category: "nightlife", x: 30, y: 34 },
  { name: "The Happy Ending", meta: "Bo-Kaap · Bar", category: "nightlife", x: 58, y: 27, glow: "lime" },
  { name: "Atlantis Guest House", meta: "Sea Point · Stay", category: "stays", x: 20, y: 58 },
  { name: "Café Mosaic", meta: "Observatory · Café", category: "food", x: 68, y: 48 },
  { name: "Harmony Health Clinic", meta: "Woodstock · Clinic", category: "care", x: 47, y: 62, glow: "lime" },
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
  const shown = VENUES.map((venue, index) => ({ venue, index })).filter(
    ({ venue }) => filter === "all" || venue.category === filter,
  );

  return (
    <div className="lp-mg">
      <div className="lp-map" aria-label="Map preview of Cape Town safe spaces">
        <svg viewBox="0 0 600 640" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id="lp-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="rgba(244,239,230,.08)" />
            </pattern>
          </defs>
          <rect width="600" height="640" fill="url(#lp-grid)" />
          <path
            d="M-20 400 C120 330 200 430 330 340 S520 260 640 300"
            fill="none"
            stroke="rgba(255,45,111,.45)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path d="M140 -20 C180 160 130 340 210 660" fill="none" stroke="rgba(244,239,230,.12)" strokeWidth="10" />
          <path d="M400 -20 C360 190 450 380 410 660" fill="none" stroke="rgba(200,255,61,.2)" strokeWidth="8" />
          <path d="M-20 160 C130 120 300 200 640 120" fill="none" stroke="rgba(244,239,230,.1)" strokeWidth="6" />
          <text x="400" y="200" fill="rgba(244,239,230,.4)" fontSize="11" fontWeight="700" letterSpacing="2.4">
            ATLANTIC SEABOARD
          </text>
          <text x="36" y="560" fill="rgba(244,239,230,.4)" fontSize="11" fontWeight="700" letterSpacing="2.4">
            CAPE TOWN CBD
          </text>
        </svg>

        {VENUES.map((v) => {
          const visible = filter === "all" || v.category === filter;
          return (
            <span
              key={v.name}
              className={`lp-pin${v.glow === "lime" ? " lp-pin--lime" : ""}${visible ? "" : " lp-pin--muted"}`}
              style={{ left: `${v.x}%`, top: `${v.y}%` }}
              title={v.name}
            >
              <Image src="/logo-mark.png" alt="" width={12} height={17} />
              {visible && filter !== "all" ? <span className="lp-pin-label">{v.name}</span> : null}
            </span>
          );
        })}

        <div className="lp-cap">
          <span>
            <strong>Cape Town</strong> · {shown.length} safe spaces in view
          </span>
          <Link href="/directory" className="lp-link-arrow">
            Open the full directory →
          </Link>
        </div>
      </div>

      <div>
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
          {shown.map(({ venue: v, index }) => (
            <div key={v.name} className="lp-venue">
              <span className="lp-t">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h4>{v.name}</h4>
                <p>{v.meta}</p>
              </div>
              <span className="lp-bdg">Verified Safe</span>
            </div>
          ))}
        </div>
        <p className="lp-note">
          Sample pilot preview. Labels are checked by people and can never be bought.
        </p>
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
    <div className="lp-ag">
      {events.map((event) => {
        const isSaved = Boolean(saved[event.slug]);
        return (
          <article key={event.slug} className="lp-event">
            <div className="lp-date" aria-hidden="true">
              <strong>{event.day}</strong>
              <span>{event.month}</span>
            </div>
            <div className="lp-event-body">
              <p className="lp-event-tag lp-lab">
                {event.tag}
                {event.isSample ? " · Sample" : ""}
              </p>
              <h4>{event.title}</h4>
              <p className="lp-event-meta">{event.meta}</p>
            </div>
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
          </article>
        );
      })}
    </div>
  );
}
