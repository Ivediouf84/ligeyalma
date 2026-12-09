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

export async function sendMessagePushNotification(params: {
  receiverId: string;
  senderId: string;
  senderName: string;
  messagePreview: string;
}) {
  try {
    if (!ensureVapidConfigured()) return;

    const [subs, unreadCount] = await Promise.all([
      prisma.pushSubscription.findMany({
        where: { userId: params.receiverId },
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      }),
      prisma.message.count({
        where: { receiverId: params.receiverId, isRead: false },
      }),
    ]);

    if (subs.length === 0) return;

    const preview =
      params.messagePreview.length > 110
        ? `${params.messagePreview.slice(0, 107)}...`
        : params.messagePreview;

    const payload = JSON.stringify({
      title: `Nouveau message de ${params.senderName}`,
      body: preview,
      url: `/messages?peerId=${encodeURIComponent(params.senderId)}`,
      unreadCount,
      tag: `ligeyalma-msg-${params.senderId}`,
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
    console.error("sendMessagePushNotification error:", error);
  }
}
