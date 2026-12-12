import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkMaintenanceBlock, checkRateLimit, getClientIp } from "@/lib/security";
import { sendUserPushNotification } from "@/lib/web-push";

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
        select: { id: true, authorId: true, title: true, kind: true },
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
        data: {
          requestId,
          userId: user.id,
          seenByAuthor: targetReq.authorId === user.id,
        },
      });
      liked = true;

      // Real-time Web Push notification (even when app is closed!) for the listing author
      if (targetReq.authorId !== user.id) {
        const kindLabel = targetReq.kind === "OFFRE" ? "votre offre" : "votre besoin";
        after(async () => {
          await sendUserPushNotification({
            receiverId: targetReq.authorId,
            title: `❤️ ${user.fullName} a aimé ${kindLabel}`,
            body: `« ${targetReq.title} » — Ouvrez Offres & Besoins pour voir qui a aimé.`,
            url: `/offres?selected=${encodeURIComponent(requestId)}`,
            tag: `ligeyalma-like-${requestId}`,
          });
        });
      }
    }

    const likersRows = await prisma.listingLike.findMany({
      where: { requestId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        user: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
      },
    });

    const likedBy = likersRows.map((r) => r.user);
    return NextResponse.json({ liked, likesCount: likedBy.length, likedBy });
  } catch (error) {
    console.error("POST /api/requests/[id]/like error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du J'aime." },
      { status: 500 }
    );
  }
}
