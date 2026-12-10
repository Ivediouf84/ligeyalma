import { NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";
import { checkMaintenanceBlock, checkRateLimit, getClientIp } from "@/lib/security";
import { isUserConnected } from "@/lib/presence";
import { sendMessagePushNotification } from "@/lib/web-push";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ conversations: [], messages: [], activePeer: null });
    }

    const { searchParams } = new URL(req.url);
    const peerId = searchParams.get("peerId");
    const threadOnly = searchParams.get("threadOnly") === "1";

    // Fast path for live polling inside an open chat: fetch ONLY active thread + block status (~15x lighter!)
    if (threadOnly && peerId && peerId !== user.id) {
      const [blocks, thread] = await Promise.all([
        prisma.userBlock.findMany({
          where: {
            OR: [
              { blockerId: user.id, blockedId: peerId },
              { blockerId: peerId, blockedId: user.id },
            ],
          },
          select: { blockerId: true, blockedId: true, reason: true },
        }),
        prisma.message.findMany({
          where: {
            OR: [
              { senderId: user.id, receiverId: peerId },
              { senderId: peerId, receiverId: user.id },
            ],
          },
          orderBy: { createdAt: "asc" },
          take: 200,
          select: {
            id: true,
            senderId: true,
            receiverId: true,
            content: true,
            isRead: true,
            createdAt: true,
          },
        }),
      ]);

      const hasUnreadFromPeer = thread.some((m) => m.senderId === peerId && !m.isRead);
      if (hasUnreadFromPeer) {
        after(async () => {
          await prisma.message
            .updateMany({
              where: { senderId: peerId, receiverId: user.id, isRead: false },
              data: { isRead: true },
            })
            .catch(() => {});
        });
      }

      const myBlock = blocks.find((b) => b.blockerId === user.id);
      const peerBlock = blocks.find((b) => b.blockerId === peerId);

      return NextResponse.json(
        {
          blockStatus: {
            blockedByMe: Boolean(myBlock),
            blockedByPeer: Boolean(peerBlock),
            reason: myBlock?.reason || null,
          },
          messages: thread,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const targetPeerId = peerId && peerId !== user.id ? peerId : null;

    // Run conversation list + active peer queries IN PARALLEL (cuts load latency in half!)
    const [allMessages, peerUser, blocks, thread] = await Promise.all([
      prisma.message.findMany({
        where: {
          OR: [{ senderId: user.id }, { receiverId: user.id }],
        },
        orderBy: { createdAt: "desc" },
        take: 300,
        select: {
          id: true,
          senderId: true,
          receiverId: true,
          content: true,
          isRead: true,
          createdAt: true,
        },
      }),
      targetPeerId
        ? prisma.user.findFirst({
            where: { id: targetPeerId, isSuspended: false },
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              phone: true,
              city: true,
              neighborhood: true,
              isOnline: true,
              lastSeenAt: true,
              isVerified: true,
              talentProfile: { select: { title: true, hourlyRate: true } },
              recruiterProfile: { select: { companyName: true, sector: true } },
            },
          })
        : Promise.resolve(null),
      targetPeerId
        ? prisma.userBlock.findMany({
            where: {
              OR: [
                { blockerId: user.id, blockedId: targetPeerId },
                { blockerId: targetPeerId, blockedId: user.id },
              ],
            },
            select: { blockerId: true, blockedId: true, reason: true },
          })
        : Promise.resolve([]),
      targetPeerId
        ? prisma.message.findMany({
            where: {
              OR: [
                { senderId: user.id, receiverId: targetPeerId },
                { senderId: targetPeerId, receiverId: user.id },
              ],
            },
            orderBy: { createdAt: "asc" },
            take: 200,
            select: {
              id: true,
              senderId: true,
              receiverId: true,
              content: true,
              isRead: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
    ]);

    // Mark incoming messages as read asynchronously AFTER response so opening a chat is instant
    if (targetPeerId && peerUser && thread.some((m) => m.senderId === targetPeerId && !m.isRead)) {
      after(async () => {
        await prisma.message
          .updateMany({
            where: { senderId: targetPeerId, receiverId: user.id, isRead: false },
            data: { isRead: true },
          })
          .catch(() => {});
      });
    }

    // Aggregate conversation metadata per distinct peer ID
    const convStats = new Map<
      string,
      { lastMessage: string; lastAt: Date; unreadCount: number }
    >();

    for (const m of allMessages) {
      const isMe = m.senderId === user.id;
      const otherId = isMe ? m.receiverId : m.senderId;
      // If we just opened this peer, their unread count is now 0
      const unreadInc = !isMe && !m.isRead && otherId !== targetPeerId ? 1 : 0;
      const existing = convStats.get(otherId);
      if (!existing) {
        convStats.set(otherId, {
          lastMessage: m.content,
          lastAt: m.createdAt,
          unreadCount: unreadInc,
        });
      } else {
        existing.unreadCount += unreadInc;
      }
    }

    // Fetch each unique peer's profile ONCE instead of duplicating it across hundreds of messages
    const uniquePeerIds = Array.from(convStats.keys());
    const peerProfiles =
      uniquePeerIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: uniquePeerIds } },
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              city: true,
              neighborhood: true,
              isOnline: true,
              lastSeenAt: true,
              talentProfile: { select: { title: true } },
              recruiterProfile: { select: { companyName: true } },
            },
          })
        : [];

    const peerMap = new Map(peerProfiles.map((p) => [p.id, p]));
    const conversations = uniquePeerIds
      .map((pid) => {
        const other = peerMap.get(pid);
        const stat = convStats.get(pid);
        if (!other || !stat) return null;
        return {
          peer: {
            id: other.id,
            fullName: other.fullName,
            avatarUrl: other.avatarUrl,
            city: other.city,
            neighborhood: other.neighborhood,
            isOnline: other.isOnline,
            isConnected: isUserConnected(other.lastSeenAt),
            subtitle:
              other.talentProfile?.title ||
              other.recruiterProfile?.companyName ||
              `${other.city}, ${other.neighborhood}`,
          },
          lastMessage: stat.lastMessage,
          lastAt: stat.lastAt,
          unreadCount: stat.unreadCount,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    const myBlock = blocks.find((b) => b.blockerId === user.id);
    const peerBlock = blocks.find((b) => b.blockerId === targetPeerId);
    const blockStatus = {
      blockedByMe: Boolean(myBlock),
      blockedByPeer: Boolean(peerBlock),
      reason: myBlock?.reason || null,
    };

    const activePeer = peerUser
      ? {
          ...peerUser,
          isConnected: isUserConnected(peerUser.lastSeenAt),
          phone: myBlock || peerBlock ? null : peerUser.phone,
        }
      : null;

    return NextResponse.json(
      {
        conversations,
        activePeer,
        blockStatus,
        messages: peerUser ? thread : [],
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("GET /api/messages error:", error);
    return NextResponse.json({ error: "Erreur messagerie" }, { status: 500 });
  }
}

const sendSchema = z
  .object({
    receiverId: z.string().trim().min(1).max(64),
    content: z.string().trim().min(1, "Message vide").max(2000),
    source: z.enum(["DIRECT", "LISTING_CONTACT"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.source === "LISTING_CONTACT" && data.content.length > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_big,
        maximum: 100,
        origin: "string",
        inclusive: true,
        message: "Le message de contact ne doit pas dépasser 100 caractères.",
        path: ["content"],
      });
    }
  });

export async function POST(req: Request) {
  try {
    const [user, body] = await Promise.all([getCurrentUser(), req.json().catch(() => null)]);
    if (!user) {
      return NextResponse.json({ error: "Connectez-vous pour envoyer un message" }, { status: 401 });
    }

    const rl = checkRateLimit(`msg:${user.id}:${getClientIp(req)}`, 45, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de messages envoyés en peu de temps. Patientez quelques instants." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Message invalide" }, { status: 400 });
    }

    if (parsed.data.receiverId === user.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas vous envoyer un message à vous-même." },
        { status: 400 }
      );
    }

    const paid = isPaidPlan(user.plan);

    // Parallelize ALL pre-send checks into a SINGLE round-trip (~5x faster than sequential queries!)
    const [maintenanceMsg, settings, receiver, existingBlock, sentCount] = await Promise.all([
      checkMaintenanceBlock(user),
      getAppSettings(),
      prisma.user.findFirst({
        where: { id: parsed.data.receiverId, isSuspended: false },
        select: { id: true },
      }),
      prisma.userBlock.findFirst({
        where: {
          OR: [
            { blockerId: user.id, blockedId: parsed.data.receiverId },
            { blockerId: parsed.data.receiverId, blockedId: user.id },
          ],
        },
        select: { blockerId: true },
      }),
      paid ? Promise.resolve(0) : prisma.message.count({ where: { senderId: user.id } }),
    ]);

    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    if (!receiver) {
      return NextResponse.json({ error: "Destinataire introuvable." }, { status: 404 });
    }

    if (existingBlock) {
      return NextResponse.json(
        {
          error:
            existingBlock.blockerId === user.id
              ? "Vous avez bloqué cet utilisateur. Débloquez-le pour lui écrire à nouveau."
              : "Impossible d'envoyer ce message : cet utilisateur ne souhaite plus recevoir vos messages.",
        },
        { status: 403 }
      );
    }

    if (!paid && sentCount >= settings.freeMaxMessages) {
      return NextResponse.json(
        {
          code: "QUOTA_EXCEEDED",
          error: `Limite du Plan Gratuit atteinte (${sentCount}/${settings.freeMaxMessages} messages). Activez votre Pass (1 000 FCFA ou 5 000 FCFA) pour continuer en illimité.`,
        },
        { status: 402 }
      );
    }

    // Single fast INSERT (no interactive transaction overhead)
    const msg = await prisma.message.create({
      data: {
        senderId: user.id,
        receiverId: receiver.id,
        content: parsed.data.content,
      },
      select: {
        id: true,
        senderId: true,
        receiverId: true,
        content: true,
        isRead: true,
        createdAt: true,
      },
    });

    // Deliver Web Push & app icon badge update AFTER sending HTTP 201 immediately
    after(async () => {
      await sendMessagePushNotification({
        receiverId: receiver.id,
        senderId: user.id,
        senderName: user.fullName,
        messagePreview: parsed.data.content,
      });
    });

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (error) {
    console.error("POST /api/messages error:", error);
    return NextResponse.json({ error: "Erreur envoi message" }, { status: 500 });
  }
}
