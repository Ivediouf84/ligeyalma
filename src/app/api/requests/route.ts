import { NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { haversineDistanceKm } from "@/lib/geo";
import {
  getAppSettings,
  getMonthlyPublicationLimit,
  getStartOfCurrentMonth,
  is1000Plan,
} from "@/lib/quotas";
import {
  checkMaintenanceBlock,
  checkRateLimit,
  getClientIp,
  isValidUploadedImage,
} from "@/lib/security";
import { isUserConnected } from "@/lib/presence";
import { notifyDomainUsersForListing } from "@/lib/domain-notifications";

function parseFiniteFloat(raw: string | null, fallback: number, min: number, max: number): number {
  const n = parseFloat(raw || "");
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().slice(0, 100).toLowerCase();
    const category = (searchParams.get("category") || "").slice(0, 120);
    const kind = (searchParams.get("kind") || "").toUpperCase();
    const lat = parseFiniteFloat(searchParams.get("lat"), 14.6928, -90, 90);
    const lng = parseFiniteFloat(searchParams.get("lng"), -17.4467, -180, 180);
    const radiusKm = parseFiniteFloat(searchParams.get("radiusKm"), 500, 0.1, 1000);
    const mine = searchParams.get("mine") === "1";
    const markLikesRead = searchParams.get("markLikesRead") === "1";
    const rawLimit = parseInt(searchParams.get("limit") || "", 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(10, Math.min(150, rawLimit))
      : mine
      ? 100
      : 40;

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Inscrivez-vous ou connectez-vous pour consulter les offres et besoins." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    if (markLikesRead) {
      after(async () => {
        await Promise.all([
          prisma.listingLike
            .updateMany({
              where: {
                request: { authorId: currentUser.id },
                seenByAuthor: false,
              },
              data: { seenByAuthor: true },
            })
            .catch(() => {}),
          prisma.listingNotification
            .updateMany({
              where: {
                userId: currentUser.id,
                seen: false,
              },
              data: { seen: true },
            })
            .catch(() => {}),
        ]);
      });
    }

    const whereClause: Record<string, unknown> = mine
      ? { authorId: currentUser.id }
      : { author: { isSuspended: false } };

    if (kind === "OFFRE" || kind === "BESOIN") {
      whereClause.kind = kind;
    }
    if (category && category !== "Tous les domaines" && category !== "Tous les métiers") {
      whereClause.category = category;
    }
    if (q) {
      whereClause.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { neighborhood: { contains: q, mode: "insensitive" } },
      ];
    }

    const rawRequests = await prisma.serviceRequest.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            neighborhood: true,
            isOnline: true,
            lastSeenAt: true,
            isVerified: true,
            recruiterProfile: { select: { companyName: true, companyType: true } },
          },
        },
        _count: { select: { proposals: true } },
        proposals: {
          include: {
            talent: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                neighborhood: true,
                isVerified: true,
                talentProfile: { select: { title: true, ratingAvg: true } },
              },
            },
          },
        },
      },
    });

    const hasMore = rawRequests.length > limit;
    const requests = hasMore ? rawRequests.slice(0, limit) : rawRequests;
    const requestIds = requests.map((r) => r.id);

    const allLikes =
      requestIds.length > 0
        ? await prisma.listingLike
            .findMany({
              where: { requestId: { in: requestIds } },
              orderBy: { createdAt: "desc" },
              take: 1000,
              select: {
                requestId: true,
                userId: true,
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    avatarUrl: true,
                    city: true,
                  },
                },
              },
            })
            .catch(() => [])
        : [];

    const likersByRequest = new Map<
      string,
      { id: string; fullName: string; avatarUrl: string | null; city: string }[]
    >();
    const myLikeSet = new Set<string>();
    for (const l of allLikes) {
      if (l.userId === currentUser.id) myLikeSet.add(l.requestId);
      const arr = likersByRequest.get(l.requestId) || [];
      arr.push(l.user);
      likersByRequest.set(l.requestId, arr);
    }

    let items = requests
      .map((r) => {
        // Privacy Fix (H-03): Never leak private proposals/quotes to unrelated or anonymous users
        const visibleProposals = !currentUser
          ? []
          : r.authorId === currentUser.id
          ? r.proposals
          : r.proposals.filter((p) => p.talentId === currentUser.id);

        const { lastSeenAt, ...safeAuthor } = r.author;
        const likedBy = likersByRequest.get(r.id) || [];
        return {
          ...r,
          author: {
            ...safeAuthor,
            isConnected: isUserConnected(lastSeenAt),
          },
          proposals: visibleProposals,
          likesCount: likedBy.length,
          likedByMe: myLikeSet.has(r.id),
          likedBy,
          distanceKm: haversineDistanceKm(lat, lng, r.lat, r.lng),
        };
      })
      .filter((r) => mine || r.distanceKm <= radiusKm);

    if (kind === "OFFRE" || kind === "BESOIN") {
      items = items.filter((r) => (r.kind || "BESOIN") === kind);
    }
    if (category && category !== "Tous les domaines" && category !== "Tous les métiers") {
      items = items.filter((r) => r.category === category);
    }
    if (q) {
      items = items.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.city.toLowerCase().includes(q) ||
          r.neighborhood.toLowerCase().includes(q)
      );
    }

    const cacheHeader = currentUser
      ? "private, no-store"
      : "public, s-maxage=30, stale-while-revalidate=120";

    return NextResponse.json(
      { requests: items, hasMore },
      { headers: { "Cache-Control": cacheHeader, Vary: "Cookie" } }
    );
  } catch (error) {
    console.error("GET /api/requests error:", error);
    return NextResponse.json({ error: "Erreur chargement offres" }, { status: 500 });
  }
}

const createRequestSchema = z.object({
  kind: z.enum(["BESOIN", "OFFRE"]).default("BESOIN"),
  title: z.string().trim().min(5, "Titre requis (min. 5 caractères)").max(160),
  category: z.string().trim().min(2).max(120),
  description: z.string().trim().min(15, "Décrivez le détail (min. 15 caractères)").max(3000),
  imageUrl: z.string().nullable().optional(),
  city: z.string().trim().min(2).max(80),
  neighborhood: z.string().trim().min(2).max(120),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  budgetMin: z.number().int().min(0).max(100_000_000),
  budgetMax: z.number().int().min(0).max(100_000_000),
  urgency: z.string().trim().max(60).default("Cette semaine"),
  contractType: z.string().trim().max(60).default("Mission ponctuelle"),
});

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Connectez-vous pour publier un besoin ou une offre" },
        { status: 401 }
      );
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`req:${user.id}:${getClientIp(req)}`, 15, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de publications récentes. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Formulaire invalide" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.imageUrl && !isValidUploadedImage(d.imageUrl)) {
      return NextResponse.json(
        { error: "Image invalide ou trop lourde (formats JPEG/PNG/WebP, moins de 1,5 Mo)." },
        { status: 400 }
      );
    }

    const settings = await getAppSettings();
    const monthlyLimit = getMonthlyPublicationLimit(
      user.plan,
      settings.freeMaxPublications,
      user.isAdmin
    );
    const startOfMonth = getStartOfCurrentMonth();

    // Atomic monthly quota enforcement inside transaction (B-04)
    const txResult = await prisma.$transaction(async (tx) => {
      if (monthlyLimit !== null) {
        const pubCount = await tx.serviceRequest.count({
          where: { authorId: user.id, createdAt: { gte: startOfMonth } },
        });
        if (pubCount >= monthlyLimit) {
          return { quotaExceeded: true as const, pubCount, monthlyLimit };
        }
      }
      const created = await tx.serviceRequest.create({
        data: {
          authorId: user.id,
          kind: d.kind,
          title: d.title,
          category: d.category,
          description: d.description,
          imageUrl: d.imageUrl || null,
          city: d.city,
          neighborhood: d.neighborhood,
          lat: d.lat,
          lng: d.lng,
          budgetMin: d.budgetMin,
          budgetMax: Math.max(d.budgetMin, d.budgetMax),
          urgency: d.urgency,
          contractType: d.contractType,
        },
      });
      return { quotaExceeded: false as const, created };
    });

    if (txResult.quotaExceeded) {
      const errorMsg = is1000Plan(user.plan)
        ? `Limite mensuelle atteinte (${txResult.pubCount}/${txResult.monthlyLimit} publications ce mois sur le Plan 1 000 FCFA). Passez au Pass Entreprise 5 000 FCFA pour publier en illimité.`
        : `Limite du Plan Gratuit atteinte (${txResult.pubCount}/${txResult.monthlyLimit} publications ce mois). Passez au Pass 1 000 FCFA (10 publications/mois) ou 5 000 FCFA (illimité).`;
      return NextResponse.json(
        {
          code: "QUOTA_EXCEEDED",
          error: errorMsg,
        },
        { status: 402 }
      );
    }

    after(() =>
      notifyDomainUsersForListing({
        requestId: txResult.created.id,
        authorId: user.id,
        authorName: user.fullName,
        kind: d.kind,
        title: txResult.created.title,
        category: txResult.created.category,
        city: txResult.created.city,
        neighborhood: txResult.created.neighborhood,
      })
    );

    return NextResponse.json({ request: txResult.created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests error:", error);
    return NextResponse.json({ error: "Erreur lors de la publication" }, { status: 500 });
  }
}
