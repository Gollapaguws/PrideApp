import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { CONSENT_KINDS, POLICY_VERSION, REQUIRED_CONSENTS, type ConsentKind } from "@/lib/consent";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// Onboarding: age attestation, profile and the consent records.
// Consent rows are append-only, with the policy version and the source.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as
      | {
          handle?: unknown;
          displayName?: unknown;
          pronouns?: unknown;
          suburb?: unknown;
          is18?: unknown;
          consents?: Record<string, unknown>;
        }
      | null;

    if (body?.is18 !== true) {
      return NextResponse.json({ error: "You must confirm you are 18 or older." }, { status: 400 });
    }

    const handle = text(body.handle, 20).toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(handle)) {
      return NextResponse.json(
        { error: "Use 3 to 20 letters, numbers or underscore for the handle." },
        { status: 400 },
      );
    }

    const consents = body.consents ?? {};
    const missing = REQUIRED_CONSENTS.filter((kind) => consents[kind] !== true);
    if (missing.length) {
      return NextResponse.json(
        { error: "Each required consent must be ticked. Nothing is ticked for you." },
        { status: 400 },
      );
    }

    const displayName = text(body.displayName, 40) || handle;
    const pronouns = text(body.pronouns, 20) || null;
    const suburb = text(body.suburb, 60) || null;

    const taken = await prisma.profile.findUnique({ where: { handle }, select: { userId: true } });
    if (taken && taken.userId !== user.id) {
      return NextResponse.json({ error: "That handle is taken. Pick another." }, { status: 409 });
    }

    const granted = [...REQUIRED_CONSENTS, "email", "push"].filter(
      (kind) => consents[kind] === true,
    ) as ConsentKind[];

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { is18Plus: true } });

      await tx.profile.upsert({
        where: { userId: user.id },
        update: { handle, displayName, pronouns, suburb },
        create: { userId: user.id, handle, displayName, pronouns, suburb },
      });

      // Append-only: the history shows what was agreed and when.
      for (const kind of granted) {
        const existing = await tx.consent.findFirst({
          where: { userId: user.id, kind, revokedAt: null, grantedAt: { not: null } },
          select: { id: true },
        });
        if (existing) continue;
        await tx.consent.create({
          data: {
            userId: user.id,
            kind,
            version: POLICY_VERSION,
            grantedAt: new Date(),
            source: "onboarding",
          },
        });
      }
    });

    return NextResponse.json({
      ok: true,
      profile: { handle, displayName },
      consents: granted.map((kind) => CONSENT_KINDS[kind]),
    });
  } catch (error) {
    return fail(error);
  }
}
