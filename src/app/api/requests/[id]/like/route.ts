import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkMaintenanceBlock, checkRateLimit, getClientIp } from "@/lib/security";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Connectez-vous pour aimer une publication." },
        { status: 401 }
      );
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`like:${user.id}:${getClientIp(req)}`, 120, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop d'actions rapides. Patientez quelques instants." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const { id: requestId } = await context.params;
    const [targetReq, existing] = await Promise.all([
      prisma.serviceRequest.findFirst({
        where: { id: requestId, author: { isSuspended: false } },
        select: { id: true },
      }),
      prisma.listingLike.findUnique({
        where: { requestId_userId: { requestId, userId: user.id } },
        select: { id: true },
      }),
    ]);

    if (!targetReq) {
      return NextResponse.json({ error: "Publication introuvable." }, { status: 404 });
    }

    let liked: boolean;
    if (existing) {
      await prisma.listingLike.delete({ where: { id: existing.id } });
      liked = false;
    } else {
      await prisma.listingLike.create({
        data: { requestId, userId: user.id },
      });
      liked = true;
    }

    const likesCount = await prisma.listingLike.count({ where: { requestId } });
    return NextResponse.json({ liked, likesCount });
  } catch (error) {
    console.error("POST /api/requests/[id]/like error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du J'aime." },
      { status: 500 }
    );
  }
}
