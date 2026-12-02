import { prisma } from "./prisma";

export const DEFAULT_FREE_QUOTAS = {
  messages: 10,
  publications: 10,
  proposals: 10,
  favorites: 10,
} as const;

// Backwards-compatible alias
export const FREE_QUOTAS = DEFAULT_FREE_QUOTAS;

export async function getAppSettings() {
  return prisma.appSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
}

export function isPaidPlan(plan: string | null | undefined): boolean {
  return Boolean(plan && plan !== "FREE");
}

export interface QuotaStatus {
  isPaid: boolean;
  limits: {
    messages: number;
    publications: number;
    proposals: number;
    favorites: number;
  };
  usage: {
    messages: number;
    publications: number;
    proposals: number;
    favorites: number;
  };
  remaining: {
    messages: number | null;
    publications: number | null;
    proposals: number | null;
    favorites: number | null;
  };
}

export async function getUserQuotaStatus(
  userId: string,
  plan: string
): Promise<QuotaStatus> {
  const [settings, messages, publications, proposals, favorites] = await Promise.all([
    getAppSettings(),
    prisma.message.count({ where: { senderId: userId } }),
    prisma.serviceRequest.count({ where: { authorId: userId } }),
    prisma.proposal.count({ where: { talentId: userId } }),
    prisma.favorite.count({ where: { userId } }),
  ]);

  const paid = isPaidPlan(plan);
  const limits = {
    messages: settings.freeMaxMessages,
    publications: settings.freeMaxPublications,
    proposals: settings.freeMaxProposals,
    favorites: settings.freeMaxFavorites,
  };

  return {
    isPaid: paid,
    limits,
    usage: { messages, publications, proposals, favorites },
    remaining: {
      messages: paid ? null : Math.max(0, limits.messages - messages),
      publications: paid ? null : Math.max(0, limits.publications - publications),
      proposals: paid ? null : Math.max(0, limits.proposals - proposals),
      favorites: paid ? null : Math.max(0, limits.favorites - favorites),
    },
  };
}
