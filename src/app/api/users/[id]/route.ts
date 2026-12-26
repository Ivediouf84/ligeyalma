import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkMaintenanceBlock, checkRateLimit, getClientIp } from "@/lib/security";
import { isUserConnected } from "@/lib/presence";
import { getUserQuotaStatus } from "@/lib/quotas";
import { isFreeQuotaExhausted } from "@/lib/credibility";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Inscrivez-vous ou connectez-vous pour consulter ce profil." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // Privacy & Suspension Fix (H-03, M-09):
    // Explicit select excludes passwordHash, email, isAdmin, isSuspended, exact lat/lng.
    // Raw phone is only exposed to authenticated users; `hasPhone` preserves credibility %.
    const user = await prisma.user.findFirst({
      where: { id, isSuspended: false },
      select: {
        id: true,
        fullName: true,
        phone: true,
        avatarUrl: true,
        role: true,
        plan: true,
        region: true,
        department: true,
        city: true,
        neighborhood: true,
        isOnline: true,
        lastSeenAt: true,
        isVerified: true,
        createdAt: true,
        talentProfile: true,
        recruiterProfile: true,
        serviceRequests: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            title: true,
            category: true,
            budgetMin: true,
            budgetMax: true,
            urgency: true,
            status: true,
            _count: { select: { proposals: true } },
          },
        },
        reviewsReceived: {
          orderBy: { createdAt: "desc" },
          take: 50,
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

    const targetQuota = await getUserQuotaStatus(user.id, user.plan, false);
    const hasPhone = Boolean(user.phone && user.phone.trim().length >= 8);
    const { lastSeenAt, ...restUser } = user;
    const safeUser = {
      ...restUser,
      isConnected: isUserConnected(lastSeenAt),
      phone: currentUser ? user.phone : null,
      hasPhone,
      quotaExhausted: isFreeQuotaExhausted(targetQuota),
    };

    return NextResponse.json({ user: safeUser, isFavorite });
  } catch (error) {
    console.error("GET /api/users/[id] error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

const reviewSchema = z.object({
  rating: z.number().int("La note doit être un entier entre 1 et 5").min(1).max(5),
  comment: z.string().trim().min(5, "Commentaire trop court (min. 5 caractères)").max(1000),
});

/**
 * Verified Review POST:
 * Only allowed after exchanging at least 1 message in Ligéyalma chat (never from cold profile visits).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [currentUser, body] = await Promise.all([
      getCurrentUser(),
      req.json().catch(() => null),
    ]);
    if (!currentUser) {
      return NextResponse.json({ error: "Connectez-vous pour laisser un avis." }, { status: 401 });
    }

    const maintenanceMsg = await checkMaintenanceBlock(currentUser);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`review:${currentUser.id}:${getClientIp(req)}`, 10, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop d'avis publiés récemment. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const { id } = await context.params;
    if (currentUser.id === id) {
      return NextResponse.json({ error: "Vous ne pouvez pas vous noter vous-même." }, { status: 400 });
    }

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Avis invalide." },
        { status: 400 }
      );
    }

    // Parallel verification: target exists + not blocked + real chat history exists!
    const [target, existingBlock, exchangedMessage, existingReview] = await Promise.all([
      prisma.user.findFirst({
        where: { id, isSuspended: false },
        select: { id: true },
      }),
      prisma.userBlock.findFirst({
        where: {
          OR: [
            { blockerId: currentUser.id, blockedId: id },
            { blockerId: id, blockedId: currentUser.id },
          ],
        },
        select: { id: true },
      }),
      prisma.message.findFirst({
        where: {
          OR: [
            { senderId: currentUser.id, receiverId: id },
            { senderId: id, receiverId: currentUser.id },
          ],
        },
        select: { id: true },
      }),
      prisma.review.findFirst({
        where: { authorId: currentUser.id, targetId: id },
        select: { id: true },
      }),
    ]);

    if (!target) {
      return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
    }
    if (existingBlock) {
      return NextResponse.json(
        { error: "Impossible de noter un utilisateur dans une discussion bloquée." },
        { status: 403 }
      );
    }
    if (!exchangedMessage) {
      return NextResponse.json(
        {
          error:
            "Vous pouvez noter un membre uniquement après avoir échangé avec lui dans la messagerie.",
        },
        { status: 403 }
      );
    }

    const review = existingReview
      ? await prisma.review.update({
          where: { id: existingReview.id },
          data: {
            rating: parsed.data.rating,
            comment: parsed.data.comment,
          },
          include: {
            author: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
          },
        })
      : await prisma.review.create({
          data: {
            authorId: currentUser.id,
            targetId: id,
            rating: parsed.data.rating,
            comment: parsed.data.comment,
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

    return NextResponse.json({ review, ratingAvg: avg, ratingCount: count }, { status: existingReview ? 200 : 201 });
  } catch (error) {
    console.error("POST /api/users/[id] review error:", error);
    return NextResponse.json({ error: "Erreur lors de l'enregistrement de l'avis." }, { status: 500 });
  }
}
