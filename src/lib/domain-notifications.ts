import { prisma } from "@/lib/prisma";
import { TRADE_DOMAINS } from "@/lib/trades";
import { sendBulkPushNotifications } from "@/lib/web-push";

interface DomainListingPayload {
  requestId: string;
  authorId: string;
  authorName: string;
  kind: "BESOIN" | "OFFRE";
  title: string;
  category: string;
  city: string;
  neighborhood: string;
}

/**
 * Notifies relevant domain users when a listing is published:
 * - BESOIN published -> notifies ALL active users in that domain (Talents, Recruiters, Both).
 * - OFFRE published  -> notifies ONLY active Talents in that domain (role TALENT or BOTH with TalentProfile).
 * Always excludes the author, suspended accounts, and blocked users.
 */
export async function notifyDomainUsersForListing(payload: DomainListingPayload) {
  try {
    const cleanCategory = payload.category.trim();
    if (!cleanCategory) return;

    const matchedDomain = TRADE_DOMAINS.find(
      (d) => d.name.toLowerCase() === cleanCategory.toLowerCase()
    );
    const domainTrades = matchedDomain?.trades ?? [];
    const primaryKeywordRaw = cleanCategory.split(/[,&]/)[0]?.trim() || "";
    const primaryKeyword = primaryKeywordRaw.length >= 4 ? primaryKeywordRaw : "";

    const blocks = await prisma.userBlock.findMany({
      where: {
        OR: [{ blockerId: payload.authorId }, { blockedId: payload.authorId }],
      },
      select: { blockerId: true, blockedId: true },
    });

    const excludedIds = new Set<string>([payload.authorId]);
    for (const b of blocks) {
      excludedIds.add(b.blockerId);
      excludedIds.add(b.blockedId);
    }
    const excludedArray = Array.from(excludedIds);

    const talentCategoryOr = [
      { category: { equals: cleanCategory, mode: "insensitive" as const } },
      ...(domainTrades.length > 0 ? [{ title: { in: domainTrades } }] : []),
      ...(primaryKeyword
        ? [{ category: { contains: primaryKeyword, mode: "insensitive" as const } }]
        : []),
    ];

    const recruiterSectorOr = [
      { sector: { equals: cleanCategory, mode: "insensitive" as const } },
      ...(primaryKeyword
        ? [{ sector: { contains: primaryKeyword, mode: "insensitive" as const } }]
        : []),
    ];

    const recipients =
      payload.kind === "OFFRE"
        ? await prisma.user.findMany({
            where: {
              isSuspended: false,
              id: { notIn: excludedArray },
              role: { in: ["TALENT", "BOTH"] },
              talentProfile: {
                is: {
                  OR: talentCategoryOr,
                },
              },
            },
            select: { id: true },
            take: 1000,
          })
        : await prisma.user.findMany({
            where: {
              isSuspended: false,
              id: { notIn: excludedArray },
              OR: [
                {
                  talentProfile: {
                    is: {
                      OR: talentCategoryOr,
                    },
                  },
                },
                {
                  recruiterProfile: {
                    is: {
                      OR: recruiterSectorOr,
                    },
                  },
                },
              ],
            },
            select: { id: true },
            take: 1000,
          });

    if (recipients.length === 0) return;

    const recipientIds = recipients.map((r) => r.id);

    await prisma.listingNotification
      .createMany({
        data: recipientIds.map((userId) => ({
          userId,
          requestId: payload.requestId,
          kind: payload.kind,
          seen: false,
        })),
        skipDuplicates: true,
      })
      .catch((err) => {
        console.error("ListingNotification createMany error:", err);
      });

    const isOffer = payload.kind === "OFFRE";
    const locText = payload.neighborhood
      ? `${payload.city}, ${payload.neighborhood}`
      : payload.city;

    await sendBulkPushNotifications({
      receiverIds: recipientIds,
      title: isOffer
        ? `Nouvelle offre • ${cleanCategory}`
        : `Nouveau besoin • ${cleanCategory}`,
      body: `${payload.title} (${locText}) — par ${payload.authorName}`,
      url: `/offres?selected=${encodeURIComponent(payload.requestId)}`,
      tag: `ligeyalma-listing-${payload.requestId}`,
    });
  } catch (error) {
    console.error("notifyDomainUsersForListing error:", error);
  }
}
