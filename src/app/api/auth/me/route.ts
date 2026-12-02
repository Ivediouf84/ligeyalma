import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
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
    return NextResponse.json({
      user: null,
      unreadMessages: 0,
      pendingProposals: 0,
      favoritesCount: 0,
      quota: null,
    });
  }
}
