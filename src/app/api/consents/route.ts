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

// Change one consent. A grant or a withdrawal is a new row, never an edit.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as
      | { kind?: unknown; granted?: unknown }
      | null;
    const kind = body?.kind as ConsentKind;
    if (!kind || !(kind in CONSENT_KINDS)) {
      return NextResponse.json({ error: "Unknown consent." }, { status: 400 });
    }
    if (typeof body?.granted !== "boolean") {
      return NextResponse.json({ error: "Send granted: true or false." }, { status: 400 });
    }

    const granted = body.granted;
    if (!granted && REQUIRED_CONSENTS.includes(kind)) {
      return NextResponse.json(
        {
          error:
            "This consent is needed to use the app. To stop, delete your account in More, or contact us.",
        },
        { status: 409 },
      );
    }

    const open = await prisma.consent.findFirst({
      where: { userId: user.id, kind, revokedAt: null, grantedAt: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });

    const now = new Date();

    if (granted && !open) {
      await prisma.consent.create({
        data: {
          userId: user.id,
          kind,
          version: POLICY_VERSION,
          grantedAt: now,
          source: "settings",
        },
      });
    }

    if (!granted && open) {
      await prisma.$transaction([
        prisma.consent.update({ where: { id: open.id }, data: { revokedAt: now } }),
        prisma.consent.create({
          data: {
            userId: user.id,
            kind,
            version: POLICY_VERSION,
            revokedAt: now,
            source: "settings",
          },
        }),
      ]);
    }

    // Withdrawing push consent also removes every device subscription at once.
    if (!granted && kind === "push") {
      await prisma.pushSubscription.deleteMany({ where: { userId: user.id } });
    }

    return NextResponse.json({ ok: true, kind, granted });
  } catch (error) {
    return fail(error);
  }
}
