/**
 * End-to-end tests for the Pride Connect messaging flow.
 *
 * Covers the delivery of a text message, a photo message and a voice-note
 * message between two matched users, against the real API routes and the real
 * database. Everything runs on Node's built-in test runner and global fetch —
 * no extra dependencies.
 *
 * The two users, their Connect profiles, dating consents, sessions and the
 * match are created directly through @prisma/client. Both users are
 * throwaway accounts with unique @test.prideapp.local emails, and every row is
 * deleted again in `after()` (the User cascades clear the rest).
 *
 * Run inside the web container (the app process and the test must see the same
 * database and the same private media volume):
 *
 *   docker compose ... exec -T web sh -c 'cd /app && node --test tests/connect-messaging.test.mjs'
 *
 * Pride Connect must be enabled for the run: CONNECT_ENABLED=1 on the web
 * service. Without it every Connect route answers 404.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { rmdir, unlink } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";

// Mirrors src/lib/age-gate.ts: the session row stores sha256(token).
const SESSION_COOKIE = "wp_session";
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

// Mirrors src/lib/consent.ts POLICY_VERSION, and the source the Connect
// consent form writes.
const POLICY_VERSION = "2026-12-01";

const prisma = new PrismaClient();

/** A minimal in-memory PNG (>= 64 bytes) with a real signature. */
function pngBytes() {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  // IHDR: width 1, height 1, 8-bit RGBA.
  const ihdr = Buffer.alloc(25);
  ihdr.writeUInt32BE(13, 0); // data length
  ihdr.write("IHDR", 4);
  ihdr.writeUInt32BE(1, 8);
  ihdr.writeUInt32BE(1, 12);
  ihdr[16] = 8; // bit depth
  ihdr[17] = 6; // colour type RGBA
  ihdr[18] = 0; // compression
  ihdr[19] = 0; // filter
  ihdr[20] = 0; // interlace
  const iend = Buffer.alloc(12);
  iend.write("IEND", 4);
  const bytes = Buffer.concat([signature, ihdr, iend]);
  if (bytes.byteLength < 64) {
    // Connect rejects anything under CONNECT_MEDIA_MIN_BYTES (64). Pad with a
    // trailing zero chunk; nothing in the pipeline parses past the header.
    return Buffer.concat([bytes, Buffer.alloc(64 - bytes.byteLength)]);
  }
  return bytes;
}

/** A minimal in-memory WebM voice note (>= 64 bytes) with a real EBML header. */
function webmBytes() {
  const header = Buffer.from([
    0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01,
  ]);
  return Buffer.concat([header, Buffer.alloc(64 - header.byteLength)]);
}

const state = {
  suffix: null,
  users: [], // user ids created by this run
  tokens: {},
  matchId: null,
  created: {}, // by email: { user, profile, consent, sessionToken }
};

/** fetch() wrapper with the session cookie and an optional JSON body. */
async function api(pathname, { method = "GET", cookie, json, form } = {}) {
  const headers = {};
  if (cookie) headers.cookie = `${SESSION_COOKIE}=${cookie}`;
  if (json !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
    ...(form ? { body: form } : {}),
    redirect: "manual",
  });
  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : await response.text();
  return { response, body };
}

before(async () => {
  state.suffix = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;

  const now = new Date();
  for (const label of ["a", "b"]) {
    const email = `connect-test-${label}-${state.suffix}@test.prideapp.local`;
    const user = await prisma.user.create({
      data: {
        email,
        status: "active",
        ageVerifiedAt: now,
        // Pride Connect is part of Pride+; grant both users a week.
        pridePlusUntil: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    const profile = await prisma.connectProfile.create({
      data: {
        userId: user.id,
        displayName: `Connect test ${label.toUpperCase()} ${state.suffix}`,
        area: "Elsewhere",
        isVisible: true,
      },
    });
    const consent = await prisma.consent.create({
      data: {
        userId: user.id,
        kind: "dating",
        version: POLICY_VERSION,
        grantedAt: now,
        revokedAt: null,
        source: "connect",
      },
    });
    const token = randomBytes(32).toString("hex");
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      },
    });
    state.users.push(user.id);
    state.tokens[user.id] = token;
    state.created[email] = { user, profile, consent, sessionToken: token };
  }

  const [first, second] = state.users;
  // userAId is always the lower id, as in src/lib/connect.ts sortedPair.
  const [userAId, userBId] = first < second ? [first, second] : [second, first];
  const match = await prisma.connectMatch.create({ data: { userAId, userBId } });
  state.matchId = match.id;

  state.userA = first;
  state.userB = second;
  state.cookieA = state.tokens[first];
  state.cookieB = state.tokens[second];
});

after(async () => {
  // Only ever touch rows this run created.
  try {
    if (state.matchId) {
      // The photo and voice files on the private volume are not removed by the
      // database cascade, so clean them up before the messages are deleted.
      const messages = await prisma.connectMessage.findMany({
        where: { matchId: state.matchId, senderId: { in: state.users } },
        select: { mediaPath: true },
      });
      const root = process.env.CONNECT_MEDIA_DIR
        ? path.resolve(process.env.CONNECT_MEDIA_DIR)
        : path.join(process.cwd(), ".private", "connect");
      for (const row of messages) {
        if (!row.mediaPath) continue;
        try {
          await unlink(path.join(root, row.mediaPath));
        } catch (error) {
          if (error?.code !== "ENOENT") throw error;
        }
      }
      // rmdir succeeds only when the directory is empty, so a run can never
      // remove another account's files or directory.
      for (const userId of state.users) {
        try {
          await rmdir(path.join(root, userId));
        } catch (error) {
          if (error?.code !== "ENOENT" && error?.code !== "ENOTEMPTY") throw error;
        }
      }
    }
  } finally {
    // Deleting the users cascades to their sessions, profiles, consents,
    // matches, messages and typing rows.
    if (state.users.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: state.users } } });
    }
    await prisma.$disconnect();
  }
});

describe("Pride Connect messaging flow", () => {
  it("answers the health endpoint, so the service under test is reachable", async () => {
    const response = await fetch(`${BASE_URL}/api/health`);
    assert.equal(response.status, 200);
  });

  it("delivers a text message from one matched user to the other", async () => {
    const body = `hello from the messaging test ${state.suffix}`;
    const sent = await api(`/api/connect/matches/${state.matchId}/messages`, {
      method: "POST",
      cookie: state.cookieA,
      json: { body },
    });
    assert.equal(sent.response.status, 201);
    assert.equal(sent.body.ok, true);
    assert.equal(sent.body.message.kind, "text");
    assert.equal(sent.body.message.body, body);
    assert.equal(sent.body.message.mine, true);

    const read = await api(`/api/connect/matches/${state.matchId}/messages`, {
      cookie: state.cookieB,
    });
    assert.equal(read.response.status, 200);
    const seen = (read.body.messages ?? []).find((m) => m.id === sent.body.message.id);
    assert.ok(seen, "user B sees user A's text message");
    assert.equal(seen.kind, "text");
    assert.equal(seen.body, body);
    assert.equal(seen.mine, false);
  });

  it("delivers a photo message and serves the bytes only to the match", async () => {
    const photo = pngBytes();
    const form = new FormData();
    form.set("kind", "photo");
    form.set("file", new Blob([photo], { type: "image/png" }), "photo.png");

    const sent = await api(`/api/connect/matches/${state.matchId}/media`, {
      method: "POST",
      cookie: state.cookieA,
      form,
    });
    assert.equal(sent.response.status, 201);
    assert.equal(sent.body.ok, true);
    assert.equal(sent.body.message.kind, "photo");
    assert.ok(sent.body.message.media?.url, "photo message has a media url");
    assert.equal(sent.body.message.media.mime, "image/png");

    // The partner can download the exact bytes, uncached.
    const media = await fetch(`${BASE_URL}${sent.body.message.media.url}`, {
      headers: { cookie: `${SESSION_COOKIE}=${state.cookieB}` },
    });
    assert.equal(media.status, 200);
    assert.equal(media.headers.get("content-type"), "image/png");
    assert.ok(
      (media.headers.get("cache-control") ?? "").includes("no-store"),
      `cache-control is no-store, got ${media.headers.get("cache-control")}`,
    );
    const bytes = Buffer.from(await media.arrayBuffer());
    assert.deepEqual(bytes, photo);

    // An anonymous request gets nothing: no bytes, just an auth error.
    const anonymous = await fetch(`${BASE_URL}${sent.body.message.media.url}`);
    assert.equal(anonymous.status, 401);
    const anonymousBody = await anonymous.text();
    assert.notEqual(anonymousBody.length, photo.byteLength);
    assert.ok(
      anonymousBody.includes("Sign in first"),
      `the anonymous request is told to sign in, got: ${anonymousBody.slice(0, 120)}`,
    );
  });

  it("delivers a voice note with its duration, and rejects anything over 60 seconds", async () => {
    const note = webmBytes();
    const durationMs = 1500;
    const form = new FormData();
    form.set("kind", "voice");
    form.set("file", new Blob([note], { type: "audio/webm" }), "note.webm");
    form.set("durationMs", String(durationMs));

    const sent = await api(`/api/connect/matches/${state.matchId}/media`, {
      method: "POST",
      cookie: state.cookieA,
      form,
    });
    assert.equal(sent.response.status, 201);
    assert.equal(sent.body.ok, true);
    assert.equal(sent.body.message.kind, "voice");
    assert.equal(sent.body.message.media.durationMs, durationMs);
    assert.equal(sent.body.message.media.mime, "audio/webm");

    // The partner reads the note back from the chat.
    const read = await api(`/api/connect/matches/${state.matchId}/messages`, {
      cookie: state.cookieB,
    });
    assert.equal(read.response.status, 200);
    const seen = (read.body.messages ?? []).find((m) => m.id === sent.body.message.id);
    assert.ok(seen, "user B sees user A's voice note");
    assert.equal(seen.kind, "voice");
    assert.equal(seen.mine, false);
    assert.equal(seen.media.durationMs, durationMs);

    const media = await fetch(`${BASE_URL}${seen.media.url}`, {
      headers: { cookie: `${SESSION_COOKIE}=${state.cookieB}` },
    });
    assert.equal(media.status, 200);
    assert.equal(media.headers.get("content-type"), "audio/webm");
    assert.deepEqual(Buffer.from(await media.arrayBuffer()), note);

    // Over the 60-second cap the app says so, in its own words.
    const tooLong = new FormData();
    tooLong.set("kind", "voice");
    tooLong.set("file", new Blob([webmBytes()], { type: "audio/webm" }), "note.webm");
    tooLong.set("durationMs", "61000");
    const rejected = await api(`/api/connect/matches/${state.matchId}/media`, {
      method: "POST",
      cookie: state.cookieA,
      form: tooLong,
    });
    assert.equal(rejected.response.status, 400);
    assert.equal(rejected.body.error, "Voice notes can be up to 60 seconds.");
  });
});
