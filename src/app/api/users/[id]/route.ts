import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const currentUser = await getCurrentUser();

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        talentProfile: true,
        recruiterProfile: true,
        serviceRequests: {
          orderBy: { createdAt: "desc" },
          include: { _count: { select: { proposals: true } } },
        },
        reviewsReceived: {
          orderBy: { createdAt: "desc" },
          include: {
            author: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Profil introuvable" }, { status: 404 });
    }

    let isFavorite = false;
    if (currentUser) {
      const fav = await prisma.favorite.findUnique({
        where: { userId_targetId: { userId: currentUser.id, targetId: id } },
      });
      isFavorite = Boolean(fav);
    }

    const { passwordHash: _, ...safeUser } = user;
    return NextResponse.json({ user: safeUser, isFavorite });
  } catch (error) {
    console.error("GET /api/users/[id] error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

const reviewSchema = z.object({
  rating: z.number().min(1).max(5),
  comment: z.string().min(5, "Commentaire trop court (min. 5 caractères)"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Connectez-vous pour laisser un avis" }, { status: 401 });
    }
    const { id } = await context.params;
    if (currentUser.id === id) {
      return NextResponse.json({ error: "Vous ne pouvez pas vous noter vous-même" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message }, { status: 400 });
    }

    const review = await prisma.review.create({
      data: {
        authorId: currentUser.id,
        targetId: id,
        rating: parsed.data.rating,
        comment: parsed.data.comment.trim(),
      },
      include: {
        author: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
      },
    });

    const stats = await prisma.review.aggregate({
      where: { targetId: id },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const avg = Math.round((stats._avg.rating || 5) * 10) / 10;
    const count = stats._count.rating;

    await Promise.all([
      prisma.talentProfile.updateMany({
        where: { userId: id },
        data: { ratingAvg: avg, ratingCount: count },
      }),
      prisma.recruiterProfile.updateMany({
        where: { userId: id },
        data: { ratingAvg: avg, ratingCount: count },
      }),
    ]);

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    console.error("POST /api/users/[id] review error:", error);
    return NextResponse.json({ error: "Erreur lors de l'enregistrement de l'avis" }, { status: 500 });
  }
}
