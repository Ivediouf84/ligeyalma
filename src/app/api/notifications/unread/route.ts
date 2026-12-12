import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { unreadMessages: 0, pendingProposals: 0, unreadLikes: 0, latestUnread: null },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const [unreadMessages, pendingProposals, unreadLikes, latest] = await Promise.all([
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
    ]);

    return NextResponse.json(
      {
        unreadMessages,
        pendingProposals,
        unreadLikes,
        latestUnread: latest
          ? {
              id: latest.id,
              senderId: latest.senderId,
              senderName: latest.sender.fullName,
              preview: latest.content.slice(0, 100),
              createdAt: latest.createdAt,
            }
          : null,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { unreadMessages: 0, pendingProposals: 0, unreadLikes: 0, latestUnread: null },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
