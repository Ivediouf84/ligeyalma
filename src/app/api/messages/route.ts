import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";
import { checkMaintenanceBlock, checkRateLimit, getClientIp } from "@/lib/security";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ conversations: [], messages: [], activePeer: null });
    }

    const { searchParams } = new URL(req.url);
    const peerId = searchParams.get("peerId");

    const allMessages = await prisma.message.findMany({
      where: {
        OR: [{ senderId: user.id }, { receiverId: user.id }],
      },
      orderBy: { createdAt: "desc" },
      take: 300,
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            neighborhood: true,
            isOnline: true,
            talentProfile: { select: { title: true } },
            recruiterProfile: { select: { companyName: true } },
          },
        },
        receiver: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            neighborhood: true,
            isOnline: true,
            talentProfile: { select: { title: true } },
            recruiterProfile: { select: { companyName: true } },
          },
        },
      },
    });

    const convMap = new Map<
      string,
      {
        peer: {
          id: string;
          fullName: string;
          avatarUrl: string | null;
          city: string;
          neighborhood: string;
          isOnline: boolean;
          subtitle: string;
        };
        lastMessage: string;
        lastAt: Date;
        unreadCount: number;
      }
    >();

    for (const m of allMessages) {
      const isMe = m.senderId === user.id;
      const other = isMe ? m.receiver : m.sender;
      const existing = convMap.get(other.id);
      const unreadInc = !isMe && !m.isRead ? 1 : 0;

      if (!existing) {
        convMap.set(other.id, {
          peer: {
            id: other.id,
            fullName: other.fullName,
            avatarUrl: other.avatarUrl,
            city: other.city,
            neighborhood: other.neighborhood,
            isOnline: other.isOnline,
            subtitle:
              other.talentProfile?.title ||
              other.recruiterProfile?.companyName ||
              `${other.city}, ${other.neighborhood}`,
          },
          lastMessage: m.content,
          lastAt: m.createdAt,
          unreadCount: unreadInc,
        });
      } else {
        existing.unreadCount += unreadInc;
      }
    }

    const conversations = Array.from(convMap.values());
    const targetPeerId = peerId || conversations[0]?.peer.id || null;

    let activePeer = null;
    let thread: typeof allMessages = [];

    if (targetPeerId && targetPeerId !== user.id) {
      const peerUser = await prisma.user.findFirst({
        where: { id: targetPeerId, isSuspended: false },
        select: {
          id: true,
          fullName: true,
          avatarUrl: true,
          phone: true,
          city: true,
          neighborhood: true,
          isOnline: true,
          isVerified: true,
          talentProfile: { select: { title: true, hourlyRate: true } },
          recruiterProfile: { select: { companyName: true, sector: true } },
        },
      });
      activePeer = peerUser;

      if (peerUser) {
        await prisma.message.updateMany({
          where: { senderId: targetPeerId, receiverId: user.id, isRead: false },
          data: { isRead: true },
        });

        thread = await prisma.message.findMany({
          where: {
            OR: [
              { senderId: user.id, receiverId: targetPeerId },
              { senderId: targetPeerId, receiverId: user.id },
            ],
          },
          orderBy: { createdAt: "asc" },
          take: 200,
          include: {
            sender: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                neighborhood: true,
                isOnline: true,
                talentProfile: { select: { title: true } },
                recruiterProfile: { select: { companyName: true } },
              },
            },
            receiver: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                neighborhood: true,
                isOnline: true,
                talentProfile: { select: { title: true } },
                recruiterProfile: { select: { companyName: true } },
              },
            },
          },
        });
      }
    }

    return NextResponse.json({
      conversations,
      activePeer,
      messages: thread,
    });
  } catch (error) {
    console.error("GET /api/messages error:", error);
    return NextResponse.json({ error: "Erreur messagerie" }, { status: 500 });
  }
}

const sendSchema = z.object({
  receiverId: z.string().trim().min(1).max(64),
  content: z.string().trim().min(1, "Message vide").max(2000),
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

    return NextResponse.json({ message: txResult.msg }, { status: 201 });
  } catch (error) {
    console.error("POST /api/messages error:", error);
    return NextResponse.json({ error: "Erreur envoi message" }, { status: 500 });
  }
}
