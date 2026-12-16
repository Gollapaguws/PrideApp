/**
 * Sample rooms for the pilot.
 *
 * These are invented for testing. Every row carries isSample = true and every
 * screen says so. They start with no messages: real words come from people.
 */

const rooms = [
  {
    slug: "sample-first-timers",
    name: "First-timers & solo travellers",
    description: "For people coming to Pride on their own or for the first time. Ask anything.",
    topic: "community",
    sortOrder: 1,
  },
  {
    slug: "sample-locals-qa",
    name: "Cape Town locals Q&A",
    description: "Questions about getting around, safe routes and where to eat.",
    topic: "local",
    sortOrder: 2,
  },
  {
    slug: "sample-trans-nonbinary",
    name: "Trans & non-binary space",
    description: "A room for trans and non-binary people. Respect pronouns.",
    topic: "community",
    sortOrder: 3,
  },
  {
    slug: "sample-access-quiet",
    name: "Access & quiet spaces",
    description: "Share step-free routes, quiet corners and sensory-friendly options.",
    topic: "access",
    sortOrder: 4,
  },
];

function buildRooms() {
  return rooms.map((room) => ({
    slug: room.slug,
    name: room.name,
    description: room.description,
    topic: room.topic,
    status: "OPEN",
    maxMembers: 200,
    slowModeSeconds: 15,
    sortOrder: room.sortOrder,
    isSample: true,
  }));
}

module.exports = { buildRooms };
