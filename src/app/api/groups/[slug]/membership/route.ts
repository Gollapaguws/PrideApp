import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { getGroupViewer } from "@/lib/groups";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type Context = { params: Promise<{ slug: string }> };

async function ready(context: Context) {
  const viewer = await getGroupViewer();
  if (viewer.state === "anon") throw new AuthError(401, "Sign in first.");
  if (viewer.state === "attest") {
    throw new AuthError(403, "Confirm you are 18+ before you join a group.");
  }
  const { slug } = await context.params;
  const group = await prisma.group.findUnique({
    where: { slug },
    select: { id: true, moderationState: true },
  });
  if (!group || group.moderationState === "closed") throw new AuthError(404, "No such group.");
  return { viewer, group };
}

// Join a group, or confirm that you are already a member.
export async function POST(_request: Request, context: Context) {
  try {
    const { viewer, group } = await ready(context);
    if (group.moderationState !== "open") {
      return NextResponse.json({ error: "This group is read only." }, { status: 403 });
    }

    await prisma.groupMember.upsert({
      where: { groupId_userId: { groupId: group.id, userId: viewer.userId } },
      update: {},
      create: { groupId: group.id, userId: viewer.userId },
    });

    const memberCount = await prisma.groupMember.count({ where: { groupId: group.id } });
    return NextResponse.json({ ok: true, joined: true, memberCount });
  } catch (error) {
    return fail(error);
  }
}

// Leave a group.
export async function DELETE(_request: Request, context: Context) {
  try {
    const { viewer, group } = await ready(context);
    await prisma.groupMember.deleteMany({
      where: { groupId: group.id, userId: viewer.userId },
    });
    const memberCount = await prisma.groupMember.count({ where: { groupId: group.id } });
    return NextResponse.json({ ok: true, joined: false, memberCount });
  } catch (error) {
    return fail(error);
  }
}
