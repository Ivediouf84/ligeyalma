import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:ngalagne84@gmail.com";
  if (!publicKey || !privateKey) {
    return false;
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function sendUserPushNotification(params: {
  receiverId: string;
  title: string;
  body: string;
  url: string;
  tag: string;
}) {
  try {
    if (!ensureVapidConfigured()) return;

    const [subs, unreadMessages, pendingProposals, unreadLikes, unreadDomainListings] =
      await Promise.all([
        prisma.pushSubscription.findMany({
          where: { userId: params.receiverId },
          select: { id: true, endpoint: true, p256dh: true, auth: true },
        }),
        prisma.message.count({
          where: { receiverId: params.receiverId, isRead: false },
        }),
        prisma.proposal.count({
          where: { request: { authorId: params.receiverId }, status: "PENDING" },
        }),
        prisma.listingLike
          .count({
            where: {
              request: { authorId: params.receiverId },
              userId: { not: params.receiverId },
              seenByAuthor: false,
            },
          })
          .catch(() => 0),
        prisma.listingNotification
          .count({
            where: {
              userId: params.receiverId,
              seen: false,
            },
          })
          .catch(() => 0),
      ]);

    if (subs.length === 0) return;

    const preview =
      params.body.length > 120 ? `${params.body.slice(0, 117)}...` : params.body;

    const payload = JSON.stringify({
      title: params.title,
      body: preview,
      url: params.url,
      unreadCount: unreadMessages + pendingProposals + unreadLikes + unreadDomainListings,
      tag: params.tag,
    });

    const expiredIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload,
            { TTL: 60 * 60 * 12 }
          );
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            expiredIds.push(sub.id);
          }
        }
      })
    );

    if (expiredIds.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { id: { in: expiredIds } },
      });
    }
  } catch (error) {
    console.error("sendUserPushNotification error:", error);
  }
}

export async function sendMessagePushNotification(params: {
  receiverId: string;
  senderId: string;
  senderName: string;
  messagePreview: string;
}) {
  return sendUserPushNotification({
    receiverId: params.receiverId,
    title: `Nouveau message de ${params.senderName}`,
    body: params.messagePreview,
    url: `/messages?peerId=${encodeURIComponent(params.senderId)}`,
    tag: `ligeyalma-msg-${params.senderId}`,
  });
}

export async function sendBulkPushNotifications(params: {
  receiverIds: string[];
  title: string;
  body: string;
  url: string;
  tag: string;
}) {
  try {
    if (params.receiverIds.length === 0 || !ensureVapidConfigured()) return;

    const subs = await prisma.pushSubscription.findMany({
      where: { userId: { in: params.receiverIds } },
      select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
    });

    if (subs.length === 0) return;

    const preview =
      params.body.length > 120 ? `${params.body.slice(0, 117)}...` : params.body;

    const expiredIds: string[] = [];
    const CHUNK_SIZE = 20;

    for (let i = 0; i < subs.length; i += CHUNK_SIZE) {
      const chunk = subs.slice(i, i + CHUNK_SIZE);
      await Promise.all(
        chunk.map(async (sub) => {
          try {
            const payload = JSON.stringify({
              title: params.title,
              body: preview,
              url: params.url,
              unreadCount: 1,
              tag: params.tag,
            });
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload,
              { TTL: 60 * 60 * 12 }
            );
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              expiredIds.push(sub.id);
            }
          }
        })
      );
    }

    if (expiredIds.length > 0) {
      await prisma.pushSubscription
        .deleteMany({
          where: { id: { in: expiredIds } },
        })
        .catch(() => {});
    }
  } catch (error) {
    console.error("sendBulkPushNotifications error:", error);
  }
}
