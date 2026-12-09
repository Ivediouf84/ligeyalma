import { NextResponse } from "next/server";
import { getCurrentUser, renewSessionCookieIfNeeded } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserQuotaStatus } from "@/lib/quotas";
import { isAllowedAdminUser } from "@/lib/admin-guard";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({
        user: null,
        unreadMessages: 0,
        pendingProposals: 0,
        favoritesCount: 0,
        quota: null,
      });
    }

    // Sliding session renewal: keeps user logged in indefinitely until explicit logout button click
    await renewSessionCookieIfNeeded(user.id);

    // Refresh live online presence (throttled to 1 write/min so green dot stays active with minimal DB load)
    const lastSeenMs = user.lastSeenAt ? new Date(user.lastSeenAt).getTime() : 0;
    if (!lastSeenMs || Date.now() - lastSeenMs > 60_000) {
      await prisma.user.updateMany({
        where: { id: user.id },
        data: { lastSeenAt: new Date() },
      });
    }

    const [unreadMessages, pendingProposals, favoritesCount, quota] = await Promise.all([
      prisma.message.count({
        where: { receiverId: user.id, isRead: false },
      }),
      prisma.proposal.count({
        where: {
          request: { authorId: user.id },
          status: "PENDING",
        },
      }),
      prisma.favorite.count({ where: { userId: user.id } }),
      getUserQuotaStatus(user.id, user.plan),
    ]);

    const { passwordHash: _, ...safeUser } = user;
    const strictIsAdmin = isAllowedAdminUser(user);
    return NextResponse.json({
      user: { ...safeUser, isAdmin: strictIsAdmin },
      unreadMessages,
      pendingProposals,
      favoritesCount,
      quota,
    });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    // Return 503 on transient DB/network errors so client does NOT falsely log out the user!
    return NextResponse.json(
      { error: "Erreur temporaire de vérification de session" },
      { status: 503 }
    );
  }
}
