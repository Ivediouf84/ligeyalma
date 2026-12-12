import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          unreadMessages: 0,
          pendingProposals: 0,
          unreadLikes: 0,
          unreadDomainListings: 0,
          latestUnread: null,
          latestDomainAlert: null,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const [
      unreadMessages,
      pendingProposals,
      unreadLikes,
      unreadDomainListings,
      latest,
      latestDomain,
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
      prisma.message.findFirst({
        where: { receiverId: user.id, isRead: false },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          senderId: true,
          content: true,
          createdAt: true,
          sender: { select: { fullName: true } },
        },
      }),
      prisma.listingNotification
        .findFirst({
          where: { userId: user.id, seen: false },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            requestId: true,
            kind: true,
            createdAt: true,
            request: {
              select: {
                title: true,
                category: true,
                city: true,
                author: { select: { fullName: true } },
              },
            },
          },
        })
        .catch(() => null),
    ]);

    return NextResponse.json(
      {
        unreadMessages,
        pendingProposals,
        unreadLikes,
        unreadDomainListings,
        latestUnread: latest
          ? {
              id: latest.id,
              senderId: latest.senderId,
              senderName: latest.sender.fullName,
              preview: latest.content.slice(0, 100),
              createdAt: latest.createdAt,
            }
          : null,
        latestDomainAlert: latestDomain
          ? {
              id: latestDomain.id,
              requestId: latestDomain.requestId,
              kind: latestDomain.kind,
              title: latestDomain.request.title,
              category: latestDomain.request.category,
              city: latestDomain.request.city,
              authorName: latestDomain.request.author.fullName,
              createdAt: latestDomain.createdAt,
            }
          : null,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        unreadMessages: 0,
        pendingProposals: 0,
        unreadLikes: 0,
        unreadDomainListings: 0,
        latestUnread: null,
        latestDomainAlert: null,
      },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
