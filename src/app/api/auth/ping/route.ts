import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("ligeyalma_session")?.value;
    if (!token) {
      return new NextResponse(null, { status: 204 });
    }
    const userId = verifyToken(token);
    if (!userId) {
      return new NextResponse(null, { status: 204 });
    }

    const { searchParams } = new URL(req.url);
    const offline = searchParams.get("offline") === "1";

    await prisma.user.updateMany({
      where: { id: userId },
      data: { lastSeenAt: offline ? null : new Date() },
    });

    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
