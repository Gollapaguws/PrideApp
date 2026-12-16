/**
 * Seed for M0: the 13 directory categories, the plans and a few countries.
 * Prices live in the database, not in the code. Run with: npm run db:seed
 */
const { PrismaClient } = require("@prisma/client");
const { buildListings } = require("./seed-listings");
const { buildEvents } = require("./seed-events");
const { buildGuides, buildCareResources } = require("./seed-guides");
const { buildRooms } = require("./seed-rooms");

const prisma = new PrismaClient();

// The 13 categories from the proposal deck, in deck order.
const categories = [
  { slug: "travel-transport", name: "Travel & Transport", group: "Travel & Stay", icon: "plane", sortOrder: 1 },
  { slug: "accommodation", name: "Accommodation", group: "Travel & Stay", icon: "bed", sortOrder: 2 },
  { slug: "health-wellness", name: "Health, Clinics & Wellness", group: "Care & Experiences", icon: "heart-pulse", sortOrder: 3 },
  { slug: "events-entertainment", name: "Queer Events & Entertainment", group: "Care & Experiences", icon: "sparkles", sortOrder: 4 },
  { slug: "tours-experiences", name: "Tours, Guides & Experiences", group: "Care & Experiences", icon: "map", sortOrder: 5 },
  { slug: "food-drink", name: "Food, Drink & Hospitality", group: "Local Economy", icon: "utensils", sortOrder: 6 },
  { slug: "shopping-business", name: "Shopping & Queer Businesses", group: "Local Economy", icon: "shopping-bag", sortOrder: 7 },
  { slug: "connect-dating", name: "Connect, Dating & Community", group: "Community & Safety", icon: "users", sortOrder: 8 },
  { slug: "safety-legal", name: "Safety, Legal & Visitor Assistance", group: "Community & Safety", icon: "shield", sortOrder: 9 },
  { slug: "organisations-advocacy", name: "LGBTQ+ Organisations & Advocacy", group: "Community & Safety", icon: "flag", sortOrder: 10 },
  { slug: "vendors-suppliers", name: "Vendors, Suppliers & Partnerships", group: "Infrastructure", icon: "briefcase", sortOrder: 11 },
  { slug: "bookings-wallet", name: "Bookings, Tickets & Wallet", group: "Infrastructure", icon: "ticket", sortOrder: 12 },
  { slug: "verification-trust", name: "Verification & Trust", group: "Infrastructure", icon: "badge-check", sortOrder: 13 },
];

// Vendor tiers and the membership cap from the proposal. All in ZAR.
const plans = [
  { code: "free-ngo", name: "NGO & emergency listing", priceZar: 0, period: "year", description: "Free for NGOs and essential health or emergency listings." },
  { code: "small-queer-owned", name: "Small LGBTQ+-owned business", priceZar: 200, period: "year", description: "R200 a year. First year may be waived." },
  { code: "verified-friendly", name: "Verified LGBTQ+-friendly business", priceZar: 300, period: "year", description: "R300 a year." },
  { code: "commercial-partner", name: "Hotel, operator or commercial partner", priceZar: 500, period: "year", description: "R500 a year." },
  { code: "pride-plus", name: "Pride+ membership", priceZar: 200, period: "year", description: "Capped at R200 a year. Emergency help is never paywalled." },
];

const countries = [
  { code: "ZA", name: "South Africa", flag: "🇿🇦" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "US", name: "United States", flag: "🇺🇸" },
];

// One country group per country. The group has a member count and no member list.
const groups = [
  {
    countryCode: "ZA",
    slug: "south-africa",
    name: "South Africa",
    description: "For people who live in South Africa and everyone coming to Cape Town. Join to show you are here. There is no member list and no group chat.",
  },
  {
    countryCode: "GB",
    slug: "united-kingdom",
    name: "United Kingdom",
    description: "For people travelling from the United Kingdom, and for anyone with ties there. Join to show you are here. There is no member list and no group chat.",
  },
  {
    countryCode: "DE",
    slug: "germany",
    name: "Germany",
    description: "For people travelling from Germany, and for anyone with ties there. Join to show you are here. There is no member list and no group chat.",
  },
  {
    countryCode: "US",
    slug: "united-states",
    name: "United States",
    description: "For people travelling from the United States, and for anyone with ties there. Join to show you are here. There is no member list and no group chat.",
  },
];

// Emergency numbers for Cape Town. Checked against the Western Cape Government
// page "Know who you can call in an emergency" and the City of Cape Town
// emergency page on 14 December 2026. Nobody has phoned them yet, so they stay
// needsRecheck until the owner signs them off.
const sosContacts = [
  {
    label: "Emergency from a cellphone",
    number: "112",
    kind: "OTHER",
    source: "https://www.westerncape.gov.za/health-wellness/know-who-you-can-call-emergency",
  },
  {
    label: "City of Cape Town emergency (landline)",
    number: "107",
    kind: "FIRE",
    source: "https://www.capetown.gov.za/general/contact-us",
  },
  {
    label: "City of Cape Town emergency (cellphone)",
    number: "021 480 7700",
    kind: "FIRE",
    source: "https://www.capetown.gov.za/general/contact-us",
  },
  {
    label: "Police (SAPS)",
    number: "10111",
    kind: "POLICE",
    source: "https://www.westerncape.gov.za/health-wellness/know-who-you-can-call-emergency",
  },
{
    label: "Ambulance",
    number: "10177",
    kind: "AMBULANCE",
    source: "https://www.westerncape.gov.za/health-wellness/know-who-you-can-call-emergency",
  },
  {
    label: "Lifeline counselling",
    number: "021 461 1113",
    kind: "CRISIS",
    source: "https://www.westerncape.gov.za/health-wellness/know-who-you-can-call-emergency",
  },
  {
    label: "Childline",
    number: "116",
    kind: "CRISIS",
    source: "https://www.westerncape.gov.za/local-government/know-who-you-can-call-emergency",
  },
];

async function main() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: category,
      create: category,
    });
  }

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: plan,
      create: plan,
    });
  }

  for (const country of countries) {
    await prisma.country.upsert({
      where: { code: country.code },
      update: country,
      create: country,
    });
  }

  for (const group of groups) {
    await prisma.group.upsert({
      where: { slug: group.slug },
      update: {
        countryCode: group.countryCode,
        name: group.name,
        description: group.description,
      },
      create: group,
    });
  }

  const categoriesBySlug = new Map(
    (await prisma.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]),
  );

  for (const listing of buildListings()) {
    const { categorySlug, ...rest } = listing;
    const categoryId = categoriesBySlug.get(categorySlug);
    if (!categoryId) throw new Error(`Unknown category in seed: ${categorySlug}`);
    await prisma.listing.upsert({
      where: { slug: listing.slug },
      update: { ...rest, categoryId },
      create: { ...rest, categoryId },
    });
  }

  for (const contact of sosContacts) {
    const existing = await prisma.sosContact.findFirst({
      where: { region: "Cape Town", country: "ZA", label: contact.label },
    });
    const data = {
      ...contact,
      region: "Cape Town",
      country: "ZA",
      verifiedAt: null,
      needsRecheck: true,
      isActive: true,
    };
    if (existing) {
      await prisma.sosContact.update({ where: { id: existing.id }, data });
    } else {
      await prisma.sosContact.create({ data });
    }
  }

  // Sample events. Upsert by slug so a restart does not add rows twice.
  for (const event of buildEvents()) {
    await prisma.event.upsert({
      where: { slug: event.slug },
      update: event,
      create: event,
    });
  }

  // Sample rooms. Upsert by slug so a restart does not add rows twice.
  for (const room of buildRooms()) {
    await prisma.room.upsert({
      where: { slug: room.slug },
      update: room,
      create: room,
    });
  }

  // Sample guides. Upsert by slug so a restart does not add rows twice.
  for (const guide of buildGuides()) {
    await prisma.guide.upsert({
      where: { slug: guide.slug },
      update: guide,
      create: guide,
    });
  }

  // Sample care entries. Upsert by fixed id so a restart does not add rows twice.
  for (const resource of buildCareResources()) {
    await prisma.careResource.upsert({
      where: { id: resource.id },
      update: resource,
      create: resource,
    });
  }

  const counts = {
    sosContacts: await prisma.sosContact.count(),
    categories: await prisma.category.count(),
    plans: await prisma.plan.count(),
    countries: await prisma.country.count(),
    groups: await prisma.group.count(),
    listings: await prisma.listing.count(),
    events: await prisma.event.count(),
    rooms: await prisma.room.count(),
    guides: await prisma.guide.count(),
    careResources: await prisma.careResource.count(),
  };
  console.log("Seed done:", counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
