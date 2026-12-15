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
        { error: "Connectez-vous pour aimer le Talent du Jour." },
        { status: 401 }
      );
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(
      `like-talent-day:${user.id}:${getClientIp(req)}`,
      120,
      10 * 60 * 1000
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop d'actions rapides. Patientez quelques instants." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const { id: talentId } = await context.params;
    const [target, existing] = await Promise.all([
      prisma.talentOfTheDay.findFirst({
        where: { id: talentId, status: "ACTIVE" },
        select: { id: true },
      }),
      prisma.talentOfTheDayLike.findUnique({
        where: { talentId_userId: { talentId, userId: user.id } },
        select: { id: true },
      }),
    ]);

    if (!target) {
      return NextResponse.json(
        { error: "Talent du Jour introuvable ou archivé." },
        { status: 404 }
      );
    }

    let liked: boolean;
    if (existing) {
      await prisma.talentOfTheDayLike.delete({ where: { id: existing.id } });
      liked = false;
    } else {
      await prisma.talentOfTheDayLike.create({
        data: { talentId, userId: user.id },
      });
      liked = true;
    }

    const likersRows = await prisma.talentOfTheDayLike.findMany({
      where: { talentId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        user: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
      },
    });

    const likedBy = likersRows.map((r) => r.user);
    return NextResponse.json({ liked, likesCount: likedBy.length, likedBy });
  } catch (error) {
    console.error("POST /api/talent-of-day/[id]/like error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du J'aime." },
      { status: 500 }
    );
  }
}
