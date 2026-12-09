import { NextResponse } from "next/server";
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

    // Bandwidth Optimization: select ONLY lightweight message fields (never repeat Base64 avatars on 300 rows!)
    const allMessages = await prisma.message.findMany({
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
    });

    // Aggregate conversation metadata per distinct peer ID first
    const convStats = new Map<
      string,
      { lastMessage: string; lastAt: Date; unreadCount: number }
    >();

    for (const m of allMessages) {
      const isMe = m.senderId === user.id;
      const otherId = isMe ? m.receiverId : m.senderId;
      const unreadInc = !isMe && !m.isRead ? 1 : 0;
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

    // Only open/mark-read a conversation when a specific peerId is explicitly requested
    const targetPeerId = peerId || null;

    let activePeer = null;
    let blockStatus: {
      blockedByMe: boolean;
      blockedByPeer: boolean;
      reason: string | null;
    } = { blockedByMe: false, blockedByPeer: false, reason: null };
    let thread: {
      id: string;
      senderId: string;
      receiverId: string;
      content: string;
      isRead: boolean;
      createdAt: Date;
    }[] = [];

    if (targetPeerId && targetPeerId !== user.id) {
      const [peerUser, blocks] = await Promise.all([
        prisma.user.findFirst({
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
        }),
        prisma.userBlock.findMany({
          where: {
            OR: [
              { blockerId: user.id, blockedId: targetPeerId },
              { blockerId: targetPeerId, blockedId: user.id },
            ],
          },
          select: { blockerId: true, blockedId: true, reason: true },
        }),
      ]);

      const myBlock = blocks.find((b) => b.blockerId === user.id);
      const peerBlock = blocks.find((b) => b.blockerId === targetPeerId);
      blockStatus = {
        blockedByMe: Boolean(myBlock),
        blockedByPeer: Boolean(peerBlock),
        reason: myBlock?.reason || null,
      };

      activePeer = peerUser
        ? {
            ...peerUser,
            isConnected: isUserConnected(peerUser.lastSeenAt),
            // Hide phone number if either party has blocked the conversation
            phone: myBlock || peerBlock ? null : peerUser.phone,
          }
        : null;

      if (peerUser) {
        await prisma.message.updateMany({
          where: { senderId: targetPeerId, receiverId: user.id, isRead: false },
          data: { isRead: true },
        });

        // Lightweight message list (~95% less bandwidth: no repeated sender/receiver avatar objects!)
        thread = await prisma.message.findMany({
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
        });
      }
    }

    return NextResponse.json(
      {
        conversations,
        activePeer,
        blockStatus,
        messages: thread,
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
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Connectez-vous pour envoyer un message" }, { status: 401 });
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`msg:${user.id}:${getClientIp(req)}`, 30, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de messages envoyés en peu de temps. Patientez quelques instants." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    if (parsed.data.receiverId === user.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas vous envoyer un message à vous-même." },
        { status: 400 }
      );
    }

    const receiver = await prisma.user.findFirst({
      where: { id: parsed.data.receiverId, isSuspended: false },
      select: { id: true },
    });
    if (!receiver) {
      return NextResponse.json({ error: "Destinataire introuvable." }, { status: 404 });
    }

    // Enforce user blocking (either direction prevents sending messages)
    const existingBlock = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: user.id, blockedId: receiver.id },
          { blockerId: receiver.id, blockedId: user.id },
        ],
      },
      select: { blockerId: true },
    });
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

    const settings = await getAppSettings();
    const txResult = await prisma.$transaction(async (tx) => {
      if (!isPaidPlan(user.plan)) {
        const sentCount = await tx.message.count({ where: { senderId: user.id } });
        if (sentCount >= settings.freeMaxMessages) {
          return { quotaExceeded: true as const, sentCount };
        }
      }
      const msg = await tx.message.create({
        data: {
          senderId: user.id,
          receiverId: receiver.id,
          content: parsed.data.content,
        },
      });
      return { quotaExceeded: false as const, msg };
    });

    if (txResult.quotaExceeded) {
      return NextResponse.json(
        {
          code: "QUOTA_EXCEEDED",
          error: `Limite du Plan Gratuit atteinte (${txResult.sentCount}/${settings.freeMaxMessages} messages). Activez votre Pass (1 000 FCFA ou 5 000 FCFA) pour continuer en illimité.`,
        },
        { status: 402 }
      );
    }

    // Trigger real background Web Push notification (and app icon badge update) for receiver
    void sendMessagePushNotification({
      receiverId: receiver.id,
      senderId: user.id,
      senderName: user.fullName,
      messagePreview: parsed.data.content,
    });

    return NextResponse.json({ message: txResult.msg }, { status: 201 });
  } catch (error) {
    console.error("POST /api/messages error:", error);
    return NextResponse.json({ error: "Erreur envoi message" }, { status: 500 });
  }
}
