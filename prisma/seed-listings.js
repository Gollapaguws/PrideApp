/**
 * Sample listings for the M1 directory.
 *
 * These are invented places in real Cape Town areas. They exist so the directory
 * can be tested at scale. They are not real businesses and must never be shown
 * as if they were. Every row has submittedById = null and a description that says
 * "Sample data", and the detail page shows a banner.
 */

const AREAS = [
  { name: "Sea Point", lat: -33.9205, lng: 18.3853 },
  { name: "Green Point", lat: -33.9065, lng: 18.4092 },
  { name: "De Waterkant", lat: -33.9155, lng: 18.4175 },
  { name: "Cape Town CBD", lat: -33.9249, lng: 18.4241 },
  { name: "Woodstock", lat: -33.9296, lng: 18.4403 },
  { name: "Observatory", lat: -33.9365, lng: 18.4718 },
  { name: "Salt River", lat: -33.9305, lng: 18.4615 },
  { name: "Bo-Kaap", lat: -33.9186, lng: 18.4142 },
  { name: "Gardens", lat: -33.9294, lng: 18.4142 },
  { name: "Camps Bay", lat: -33.9503, lng: 18.3776 },
  { name: "Hout Bay", lat: -34.0346, lng: 18.3595 },
  { name: "Muizenberg", lat: -34.1051, lng: 18.4704 },
  { name: "Claremont", lat: -33.9816, lng: 18.4662 },
  { name: "Bellville", lat: -33.9033, lng: 18.6292 },
  { name: "Athlone", lat: -33.9633, lng: 18.5039 },
  { name: "Langa", lat: -33.9443, lng: 18.5244 },
  { name: "Khayelitsha", lat: -34.0403, lng: 18.6778 },
  { name: "Mitchells Plain", lat: -34.0233, lng: 18.6156 },
  { name: "Constantia", lat: -34.0236, lng: 18.4378 },
  { name: "Century City", lat: -33.8915, lng: 18.5095 },
];

const CATEGORY_TEMPLATES = [
  {
    slug: "travel-transport",
    count: 18,
    bases: ["Airport Shuttle", "Rainbow Transfer Co", "Cape Queer Rides", "Coastal Car Hire"],
    blurb: "Transfers, shuttles and accessible transport. Drivers briefed on LGBTQ+ safety.",
    priceBands: ["R", "RR", "RRR"],
  },
  {
    slug: "accommodation",
    count: 18,
    bases: ["Guesthouse", "Boutique Hotel", "Shared Stay", "Self-Catering Flat"],
    blurb: "Places to stay that welcome LGBTQ+ travellers and same-sex couples.",
    priceBands: ["R", "RR", "RRR"],
  },
  {
    slug: "health-wellness",
    count: 18,
    bases: ["Wellness Clinic", "Community Health Centre", "Counselling Practice", "PrEP Clinic"],
    blurb: "Clinics, testing, PrEP and PEP referrals, trans-affirming care and counselling.",
    priceBands: ["R", "RR"],
  },
  {
    slug: "events-entertainment",
    count: 18,
    bases: ["Drag Night", "Pride Social", "Queer Film Evening", "Dance Party"],
    blurb: "Events from community meetups to club nights and drag shows.",
    priceBands: ["R", "RR"],
  },
  {
    slug: "tours-experiences",
    count: 16,
    bases: ["Queer History Walk", "Guided Day Tour", "Wine Tour", "Peninsula Tour"],
    blurb: "Accredited guides and small-group tours, including queer history walks.",
    priceBands: ["RR", "RRR"],
  },
  {
    slug: "food-drink",
    count: 18,
    bases: ["Cafe", "Bistro", "Bar", "Catering Co"],
    blurb: "Restaurants, bars, cafés and caterers that welcome everyone.",
    priceBands: ["R", "RR", "RRR"],
  },
  {
    slug: "shopping-business",
    count: 14,
    bases: ["Fashion Studio", "Beauty Bar", "Artisan Shop", "Bookshop"],
    blurb: "Queer-owned shops, makers and professional services.",
    priceBands: ["R", "RR"],
  },
  {
    slug: "connect-dating",
    count: 14,
    bases: ["Country Group Meetup", "Interest Group", "Travel Companion Circle", "Community Night"],
    blurb: "Meetups and groups. Adult matching is not built in the pilot.",
    priceBands: ["R"],
  },
  {
    slug: "safety-legal",
    count: 12,
    bases: ["Visitor Legal Aid", "Safety Walk Service", "Victim Support Office"],
    blurb: "Legal aid, victim support and visitor assistance. Free to reach.",
    priceBands: ["R"],
  },
  {
    slug: "organisations-advocacy",
    count: 10,
    bases: ["Community Trust", "Rights Coalition", "Youth Support Group", "Health NGO"],
    blurb: "NGOs and advocacy groups. Listings are free for NGOs.",
    priceBands: ["R"],
  },
  {
    slug: "vendors-suppliers",
    count: 12,
    bases: ["Event Supplier", "Sound & Light Co", "Performer Collective", "Decor Studio"],
    blurb: "Suppliers and performers for event organisers.",
    priceBands: ["R", "RR", "RRR"],
  },
  {
    slug: "bookings-wallet",
    count: 14,
    bases: ["Ticket Desk", "Booking Agent", "Reservation Office"],
    blurb: "Where to buy tickets and reserve. Payments are not in the pilot.",
    priceBands: ["R", "RR"],
  },
  {
    slug: "verification-trust",
    count: 18,
    bases: ["Verification Partner", "Trust Office", "Review Panel"],
    blurb: "The people and partners who check ownership, licences and conduct.",
    priceBands: ["R"],
  },
];

const LANGUAGES = [["en"], ["en", "af"], ["en", "af", "xh"], ["en", "xh", "zu"], ["en", "fr"], ["en", "de", "pt"]];
const ACCESS = [
  "Step-free entrance and accessible toilet",
  "Step-free entrance",
  "Lift access, no step-free toilet",
  "Not assessed yet",
];
const TRUST = [
  "VERIFIED_OWNED",
  "VERIFIED_OWNED",
  "VERIFIED_OWNED",
  "VERIFIED_OWNED",
  "VERIFIED_FRIENDLY",
  "VERIFIED_FRIENDLY",
  "VERIFIED_FRIENDLY",
  "COMMUNITY_SUPPORTER",
];

// Deterministic random numbers, so every seed run writes the same rows.
function rng(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(list, random) {
  return list[Math.floor(random() * list.length)];
}

function buildListings() {
  const rows = [];
  let n = 0;

  for (const template of CATEGORY_TEMPLATES) {
    for (let i = 0; i < template.count; i += 1) {
      const random = rng(1000 + n);
      const area = AREAS[(n * 7 + i) % AREAS.length];
      const base = template.bases[i % template.bases.length];
      const name = `${area.name} ${base}`;
      const jitter = (random() - 0.5) * 0.02;

      rows.push({
        slug: `sample-${String(n + 1).padStart(3, "0")}`,
        name,
        categorySlug: template.slug,
        description: `${template.blurb} Sample data for the M1 directory. This is not a real business.`,
        address: `${area.name}, Cape Town`,
        lat: area.lat + jitter,
        lng: area.lng + jitter,
        phone: `+27 21 000 ${String(1000 + n).slice(-4)}`,
        website: null,
        priceBand: pick(template.priceBands, random),
        accessibility: pick(ACCESS, random),
        languages: pick(LANGUAGES, random),
        trustStatus: pick(TRUST, random),
      });
      n += 1;
    }
  }

  return rows;
}

module.exports = { buildListings, CATEGORY_TEMPLATES };
