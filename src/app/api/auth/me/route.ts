import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearSessionCookie, getCurrentUser, renewSessionCookieIfNeeded } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserQuotaStatus } from "@/lib/quotas";
import { isAllowedAdminUser } from "@/lib/admin-guard";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      // If a stale/invalid/suspended session cookie was present, clear it so the client never loops
      const cookieStore = await cookies();
      if (cookieStore.get("ligeyalma_session")?.value) {
        await clearSessionCookie();
      }
      return NextResponse.json(
        {
          user: null,
          unreadMessages: 0,
          pendingProposals: 0,
          unreadLikes: 0,
          unreadDomainListings: 0,
          favoritesCount: 0,
          quota: null,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // Sliding session renewal: keeps user logged in indefinitely until explicit logout button click
    // (Note: getCurrentUser() already updates lastSeenAt non-blocking at most once per minute)
    await renewSessionCookieIfNeeded(user.id);

    const strictIsAdmin = isAllowedAdminUser(user);
    const [
      unreadMessages,
      pendingProposals,
      unreadLikes,
      unreadDomainListings,
      favoritesCount,
      quota,
    ] = await Promise.all([
      prisma.message.count({
        where: { receiverId: user.id, isRead: false },
      }),
      prisma.proposal.count({
        where: {
          request: { authorId: user.id },
          status: "PENDING",
        },
      }),
      prisma.listingLike
        .count({
          where: {
            request: { authorId: user.id },
            userId: { not: user.id },
            seenByAuthor: false,
          },
        })
        .catch(() => 0),
      prisma.listingNotification
        .count({
          where: {
            userId: user.id,
            seen: false,
          },
        })
        .catch(() => 0),
      prisma.favorite.count({ where: { userId: user.id } }),
      getUserQuotaStatus(user.id, user.plan, strictIsAdmin),
    ]);

    const { passwordHash: _, ...safeUser } = user;
    return NextResponse.json({
      user: { ...safeUser, isAdmin: strictIsAdmin },
      unreadMessages,
      pendingProposals,
      unreadLikes,
      unreadDomainListings,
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
