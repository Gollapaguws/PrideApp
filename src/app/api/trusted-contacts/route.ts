import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const MAX_CONTACTS = 5;

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const contacts = await prisma.trustedContact.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, phone: true, notifyScope: true },
    });

    return NextResponse.json({ contacts, signedIn: true });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as
      | { name?: unknown; phone?: unknown }
      | null;
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";

    if (name.length < 1 || name.length > 80) {
      return NextResponse.json({ error: "Give the contact a name." }, { status: 400 });
    }
    if (phone.length < 3 || phone.length > 30) {
      return NextResponse.json({ error: "Give a phone number." }, { status: 400 });
    }

    const count = await prisma.trustedContact.count({ where: { userId: user.id } });
    if (count >= MAX_CONTACTS) {
      return NextResponse.json(
        { error: `You can keep ${MAX_CONTACTS} contacts. Remove one first.` },
        { status: 409 },
      );
    }

    const contact = await prisma.trustedContact.create({
      data: { userId: user.id, name, phone },
      select: { id: true, name: true, phone: true, notifyScope: true },
    });

    return NextResponse.json(contact, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
