import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ favorites: [] });
    }

    const favorites = await prisma.favorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        target: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            neighborhood: true,
            lat: true,
            lng: true,
            isOnline: true,
            isVerified: true,
            role: true,
            talentProfile: true,
            recruiterProfile: true,
          },
        },
      },
    });

    return NextResponse.json({ favorites });
  } catch (error) {
    console.error("GET /api/favorites error:", error);
    return NextResponse.json({ error: "Erreur favoris" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Connectez-vous pour enregistrer des favoris" }, { status: 401 });
    }

    const { targetId } = (await req.json()) as { targetId?: string };
    if (!targetId) {
      return NextResponse.json({ error: "targetId requis" }, { status: 400 });
    }

    const existing = await prisma.favorite.findUnique({
      where: { userId_targetId: { userId: user.id, targetId } },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ isFavorite: false });
    } else {
      if (!isPaidPlan(user.plan)) {
        const [settings, favCount] = await Promise.all([
          getAppSettings(),
          prisma.favorite.count({ where: { userId: user.id } }),
        ]);
        if (favCount >= settings.freeMaxFavorites) {
          return NextResponse.json(
            {
              code: "QUOTA_EXCEEDED",
              error: `Limite du Plan Gratuit atteinte (${favCount}/${settings.freeMaxFavorites} favoris). Passez au Pass payant pour des favoris illimités.`,
            },
            { status: 402 }
          );
        }
      }
      await prisma.favorite.create({
        data: { userId: user.id, targetId },
      });
      return NextResponse.json({ isFavorite: true });
    }
  } catch (error) {
    console.error("POST /api/favorites error:", error);
    return NextResponse.json({ error: "Erreur favori" }, { status: 500 });
  }
}
