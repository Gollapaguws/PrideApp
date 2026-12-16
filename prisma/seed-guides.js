/**
 * Sample guides and sample care resources.
 *
 * These rows are invented for testing. Every row carries isSample = true and
 * every screen says so. Real care entries must come from named sources with a
 * last-checked date. No sample entry points at a real service.
 */

const SAMPLE_DATE = new Date(Date.UTC(2026, 11, 1, 10, 0, 0)); // 1 Dec 2026, 12:00 SAST

const guides = [
  {
    slug: "sample-guide-first-pride",
    title: "Your first Pride",
    summary: "What to expect on your first Pride, and how to make the day easier.",
    body: [
      "Sample data. This guide is invented for testing the app. It is not real advice.",
      "Pride can be loud and busy. Pick one or two things you really want to see, and leave room to rest. It is fine to go for an hour and then go home.",
      "Bring water, sunscreen, a charged phone and a meeting point with friends in case you lose each other. Check the weather and wear shoes you can walk in.",
      "If you feel overwhelmed, step to the side of the route or find a quieter spot. You do not have to stay. You can always come back next year.",
    ].join("\n\n"),
    sortOrder: 1,
  },
  {
    slug: "sample-guide-parade-day",
    title: "Parade day logistics",
    summary: "A simple plan for parade day: travel, meeting points, water and getting home.",
    body: [
      "Sample data. This guide is invented for testing the app. It is not real advice.",
      "Plan your trip to the start and your trip home before you go. Check road closures with the organiser on the day, and leave extra time for traffic and crowds.",
      "Agree on a meeting point with your group that is away from the loudest part of the route. Write it down, because phone signal can be slow in a crowd.",
      "Carry water and a snack. Keep your bag zipped and your phone charged. If you need help, find a marshal or call 112.",
    ].join("\n\n"),
    sortOrder: 2,
  },
  {
    slug: "sample-guide-accessible-venues",
    title: "Access and accessible venues",
    summary: "How to check access before you go, and what to ask an organiser.",
    body: [
      "Sample data. This guide is invented for testing the app. It is not real advice.",
      "Event listings carry accessibility notes where the organiser gave them. If a note says a venue is step-free, that is what the organiser told us. It is not a site inspection by the app.",
      "Before you travel, ask the organiser about step-free entry, accessible toilets, seating and hearing loops. Ask about the nearest drop-off point too.",
      "If the notes are missing, call the venue. If you find that the notes are wrong, tell an admin so we can fix the listing.",
    ].join("\n\n"),
    sortOrder: 3,
  },
  {
    slug: "sample-guide-trans-resources",
    title: "Trans-specific resources",
    summary: "Where to look for trans-affirming care and support, and what to check.",
    body: [
      "Sample data. This guide is invented for testing the app. It is not real advice.",
      "The care resources page lists support services, each with the name of the source and the date it was last checked. Start there for trans-affirming care, mental health support and legal help.",
      "Before you make an appointment, ask the service what its current name and fees are, and whether it has experience with trans patients. A listing is not a promise.",
      "If you need urgent help, call 112 or use the SOS page. The app does not send help for you.",
    ].join("\n\n"),
    sortOrder: 4,
  },
  {
    slug: "sample-guide-arriving-alone",
    title: "Arriving alone",
    summary: "Coming to Pride on your own can be good. Here is how to make it easier.",
    body: [
      "Sample data. This guide is invented for testing the app. It is not real advice.",
      "Many people come to Pride alone. Pick one thing to do first, like a meetup or a quiet event, and give yourself the option to leave early.",
      "The rooms in the app are a way to talk to people before you go. Start with a themed room and say that it is your first Pride. People are usually kind to first-timers.",
      "Have a way to get home. Share your plan with a friend or a trusted contact. You can save up to five trusted contacts on the SOS page.",
    ].join("\n\n"),
    sortOrder: 5,
  },
];

const careResources = [
  {
    id: "sample-care-crisis-line",
    name: "Sample crisis line (not a real service)",
    kind: "crisis_line",
    description: "Sample data. Invented for testing the care page. Not a real service. Do not call.",
    sortOrder: 1,
  },
  {
    id: "sample-care-mental-health",
    name: "Sample mental health support (not a real service)",
    kind: "mental_health",
    description: "Sample data. Invented for testing the care page. Not a real service.",
    sortOrder: 2,
  },
  {
    id: "sample-care-sexual-health",
    name: "Sample sexual health clinic (not a real clinic)",
    kind: "sexual_health",
    description: "Sample data. Invented for testing the care page. Not a real clinic.",
    sortOrder: 3,
  },
  {
    id: "sample-care-clinic",
    name: "Sample affirming clinic (not a real clinic)",
    kind: "clinic",
    description: "Sample data. Invented for testing the care page. Not a real clinic.",
    sortOrder: 4,
  },
  {
    id: "sample-care-legal",
    name: "Sample legal help line (not a real service)",
    kind: "legal",
    description: "Sample data. Invented for testing the care page. Not a real service.",
    sortOrder: 5,
  },
  {
    id: "sample-care-shelter",
    name: "Sample shelter (not a real service)",
    kind: "shelter",
    description: "Sample data. Invented for testing the care page. Not a real service.",
    sortOrder: 6,
  },
];

function buildGuides() {
  return guides.map((guide) => ({
    slug: guide.slug,
    title: guide.title,
    summary: guide.summary,
    body: guide.body,
    sourceName: null,
    sourceUrl: null,
    status: "published",
    sortOrder: guide.sortOrder,
    isSample: true,
  }));
}

function buildCareResources() {
  return careResources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    kind: resource.kind,
    description: resource.description,
    phone: null,
    url: "https://example.org/sample-care",
    address: null,
    sourceName: "Sample source (invented)",
    sourceUrl: "https://example.org/sample-source",
    lastVerifiedAt: SAMPLE_DATE,
    status: "published",
    sortOrder: resource.sortOrder,
    isSample: true,
  }));
}

module.exports = { buildGuides, buildCareResources };
