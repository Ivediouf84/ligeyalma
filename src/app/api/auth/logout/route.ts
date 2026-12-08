import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie, verifyToken } from "@/lib/auth";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("ligeyalma_session")?.value;
    const userId = token ? verifyToken(token) : null;
    if (userId) {
      await prisma.user.updateMany({
        where: { id: userId },
        data: { lastSeenAt: null },
      });
    }
  } catch {
    // ignore presence update error on logout
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
