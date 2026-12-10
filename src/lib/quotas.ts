import { prisma } from "./prisma";

export const DEFAULT_FREE_QUOTAS = {
  messages: 10,
  publications: 3, // 3 publications / mois pour le Plan Gratuit
  proposals: 10,
  favorites: 10,
} as const;

export const PLAN_1000_MONTHLY_PUBLICATIONS = 10; // 10 publications / mois pour les Plans 1 000 FCFA

// Backwards-compatible alias
export const FREE_QUOTAS = DEFAULT_FREE_QUOTAS;

const SETTINGS_TTL_MS = 30_000;
let cachedSettings: Awaited<ReturnType<typeof prisma.appSettings.upsert>> | null = null;
let cachedSettingsAt = 0;

export function invalidateAppSettingsCache() {
  cachedSettings = null;
  cachedSettingsAt = 0;
}

export async function getAppSettings() {
  if (cachedSettings && Date.now() - cachedSettingsAt < SETTINGS_TTL_MS) {
    return cachedSettings;
  }
  const fresh = await prisma.appSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
  cachedSettings = fresh;
  cachedSettingsAt = Date.now();
  return fresh;
}

export function isPaidPlan(plan: string | null | undefined): boolean {
  return Boolean(plan && plan !== "FREE");
}

export function is1000Plan(plan: string | null | undefined): boolean {
  return plan === "TALENT_1000" || plan === "PARTICULIER_1000";
}

export function getStartOfCurrentMonth(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
}

/**
 * Retourne la limite mensuelle de publications (Offres + Besoins) :
 * - Admin ou ENTREPRISE_5000 : null (illimité)
 * - TALENT_1000 ou PARTICULIER_1000 : 10 / mois
 * - FREE : settings.freeMaxPublications (3 / mois par défaut)
 */
export function getMonthlyPublicationLimit(
  plan: string | null | undefined,
  freeMaxPublications: number,
  isAdmin?: boolean
): number | null {
  if (isAdmin || plan === "ENTREPRISE_5000") return null;
  if (is1000Plan(plan)) return PLAN_1000_MONTHLY_PUBLICATIONS;
  return freeMaxPublications;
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
  const startOfMonth = getStartOfCurrentMonth();
  const [settings, messages, publicationsThisMonth, proposals, favorites] = await Promise.all([
    getAppSettings(),
    prisma.message.count({ where: { senderId: userId } }),
    prisma.serviceRequest.count({
      where: { authorId: userId, createdAt: { gte: startOfMonth } },
    }),
    prisma.proposal.count({ where: { talentId: userId } }),
    prisma.favorite.count({ where: { userId } }),
  ]);

  const paid = isPaidPlan(plan);
  const pubLimit = getMonthlyPublicationLimit(plan, settings.freeMaxPublications);

  const limits = {
    messages: settings.freeMaxMessages,
    publications: pubLimit ?? 0,
    proposals: settings.freeMaxProposals,
    favorites: settings.freeMaxFavorites,
  };

  return {
    isPaid: paid,
    limits,
    usage: { messages, publications: publicationsThisMonth, proposals, favorites },
    remaining: {
      messages: paid ? null : Math.max(0, limits.messages - messages),
      publications:
        pubLimit === null ? null : Math.max(0, pubLimit - publicationsThisMonth),
      proposals: paid ? null : Math.max(0, limits.proposals - proposals),
      favorites: paid ? null : Math.max(0, limits.favorites - favorites),
    },
  };
}
