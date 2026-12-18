import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import {
  CONNECT_LIMITS,
  CONNECT_TAGS,
  connectEditLimitReached,
  connectEnabled,
  connectProfileCardSelect,
  isConnectArea,
  isConnectStyle,
  isConnectTag,
  requireConnectUser,
} from "@/lib/connect";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  return text.length > max ? text.slice(0, max) : text;
}

// Read my own Connect profile, or null when I have not made one.
export async function GET() {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();

    const profile = await prisma.connectProfile.findUnique({
      where: { userId: user.id },
      select: connectProfileCardSelect,
    });
    return NextResponse.json({ ok: true, profile });
  } catch (error) {
    return fail(error);
  }
}

// Create or update my Connect profile. 10 profile and photo changes a day.
export async function PUT(request: Request) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
    }

    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    if (displayName.length < CONNECT_LIMITS.nameMin || displayName.length > CONNECT_LIMITS.nameMax) {
      return NextResponse.json(
        { error: `Write a name of ${CONNECT_LIMITS.nameMin} to ${CONNECT_LIMITS.nameMax} characters.` },
        { status: 400 },
      );
    }
    const bio = cleanText(body.bio, CONNECT_LIMITS.bioMax);
    if (typeof body.bio === "string" && body.bio.trim().length > CONNECT_LIMITS.bioMax) {
      return NextResponse.json(
        { error: `Keep the bio to ${CONNECT_LIMITS.bioMax} characters or fewer.` },
        { status: 400 },
      );
    }
    const area = body.area;
    if (!isConnectArea(area)) {
      return NextResponse.json({ error: "Pick an area from the list." }, { status: 400 });
    }

    const rawTags = Array.isArray(body.tags) ? body.tags : [];
    const tags: string[] = [];
    for (const tag of rawTags) {
      if (!isConnectTag(tag)) {
        return NextResponse.json({ error: "Pick tags from the list only." }, { status: 400 });
      }
      if (!tags.includes(tag)) tags.push(tag);
    }
    if (tags.length > CONNECT_LIMITS.tagsMax) {
      return NextResponse.json(
        { error: `Pick up to ${CONNECT_LIMITS.tagsMax} tags.` },
        { status: 400 },
      );
    }
    if (tags.some((tag) => !(CONNECT_TAGS as readonly string[]).includes(tag))) {
      return NextResponse.json({ error: "Pick tags from the list only." }, { status: 400 });
    }

    const styleRaw = typeof body.relationshipStyle === "string" ? body.relationshipStyle.trim() : "";
    if (styleRaw && !isConnectStyle(styleRaw)) {
      return NextResponse.json({ error: "Pick a relationship style from the list, or none." }, { status: 400 });
    }
    const relationshipStyle = styleRaw || null;

    for (const key of ["prompt1", "prompt2"] as const) {
      if (typeof body[key] === "string" && (body[key] as string).trim().length > CONNECT_LIMITS.promptMax) {
        return NextResponse.json(
          { error: `Keep each prompt answer to ${CONNECT_LIMITS.promptMax} characters or fewer.` },
          { status: 400 },
        );
      }
    }
    const prompt1 = cleanText(body.prompt1, CONNECT_LIMITS.promptMax);
    const prompt2 = cleanText(body.prompt2, CONNECT_LIMITS.promptMax);

    const wantsVisible = body.isVisible === true;

    if (await connectEditLimitReached(user.id)) {
      return NextResponse.json(
        { error: `You reached the limit of ${CONNECT_LIMITS.editsPerDay} profile changes a day. Try again tomorrow.` },
        { status: 429 },
      );
    }

    const existing = await prisma.connectProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        hiddenByAdmin: true,
        isVisible: true,
        _count: { select: { photos: true } },
      },
    });

    if (existing?.hiddenByAdmin && wantsVisible) {
      return NextResponse.json(
        { error: "A moderator hid this profile. It stays hidden." },
        { status: 403 },
      );
    }
    if (wantsVisible && (existing?._count.photos ?? 0) === 0) {
      return NextResponse.json(
        { error: "Add at least one photo before you turn on visibility." },
        { status: 400 },
      );
    }

    const data = {
      displayName,
      bio,
      area,
      tags,
      relationshipStyle,
      prompt1,
      prompt2,
      isVisible: wantsVisible,
      ...(wantsVisible ? { closedAt: null } : {}),
    };

    const profile = await prisma.$transaction(async (tx) => {
      const saved = await tx.connectProfile.upsert({
        where: { userId: user.id },
        update: data,
        create: { userId: user.id, ...data },
        select: { id: true, isVisible: true, hiddenByAdmin: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "connect.profile_saved",
          entity: "ConnectProfile",
          entityId: saved.id,
          before: existing
            ? { isVisible: existing.isVisible, hiddenByAdmin: existing.hiddenByAdmin }
            : undefined,
          after: {
            displayName,
            area,
            tags,
            relationshipStyle,
            isVisible: saved.isVisible,
          },
        },
      });
      return saved;
    });

    return NextResponse.json({ ok: true, profile });
  } catch (error) {
    return fail(error);
  }
}
