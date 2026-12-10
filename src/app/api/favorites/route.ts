import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";
import { checkMaintenanceBlock } from "@/lib/security";
import { isUserConnected } from "@/lib/presence";

const favoriteSchema = z.object({
  targetId: z.string().trim().min(1, "targetId requis").max(64),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ favorites: [] });
    }

    const favorites = await prisma.favorite.findMany({
      where: { userId: user.id, target: { isSuspended: false } },
      orderBy: { createdAt: "desc" },
      take: 100,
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
            lastSeenAt: true,
            isVerified: true,
            role: true,
            talentProfile: {
              select: { title: true, ratingAvg: true, ratingCount: true },
            },
            recruiterProfile: {
              select: { companyName: true, sector: true, ratingAvg: true, ratingCount: true },
            },
          },
        },
      },
    });

    const formatted = favorites.map((f) => {
      const { lastSeenAt, ...restTarget } = f.target;
      return {
        ...f,
        target: {
          ...restTarget,
          isConnected: isUserConnected(lastSeenAt),
        },
      };
    });

    return NextResponse.json(
      { favorites: formatted },
      { headers: { "Cache-Control": "private, no-store" } }
    );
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

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rawBody = await req.json();
    const parsed = favoriteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "targetId requis" }, { status: 400 });
    }
    const { targetId } = parsed.data;

    if (targetId === user.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas vous ajouter vous-même en favori." },
        { status: 400 }
      );
    }

    const target = await prisma.user.findFirst({
      where: { id: targetId, isSuspended: false },
      select: { id: true },
    });
    if (!target) {
      return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
    }

    const existing = await prisma.favorite.findUnique({
      where: { userId_targetId: { userId: user.id, targetId } },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ isFavorite: false });
    } else {
      const settings = await getAppSettings();
      const txResult = await prisma.$transaction(async (tx) => {
        if (!isPaidPlan(user.plan)) {
          const favCount = await tx.favorite.count({ where: { userId: user.id } });
          if (favCount >= settings.freeMaxFavorites) {
            return { quotaExceeded: true as const, favCount };
          }
        }
        await tx.favorite.create({
          data: { userId: user.id, targetId },
        });
        return { quotaExceeded: false as const };
      });

      if (txResult.quotaExceeded) {
        return NextResponse.json(
          {
            code: "QUOTA_EXCEEDED",
            error: `Limite du Plan Gratuit atteinte (${txResult.favCount}/${settings.freeMaxFavorites} favoris). Passez au Pass payant pour des favoris illimités.`,
          },
          { status: 402 }
        );
      }

      return NextResponse.json({ isFavorite: true });
    }
  } catch (error) {
    console.error("POST /api/favorites error:", error);
    return NextResponse.json({ error: "Erreur favori" }, { status: 500 });
  }
}
