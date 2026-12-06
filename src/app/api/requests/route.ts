import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { haversineDistanceKm } from "@/lib/geo";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";
import { checkMaintenanceBlock, checkRateLimit, getClientIp } from "@/lib/security";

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

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Inscrivez-vous ou connectez-vous pour consulter les offres et besoins." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const requests = await prisma.serviceRequest.findMany({
      where: mine && currentUser
        ? { authorId: currentUser.id }
        : { author: { isSuspended: false } },
      orderBy: { createdAt: "desc" },
      take: 150,
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            neighborhood: true,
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

    let items = requests
      .map((r) => {
        // Privacy Fix (H-03): Never leak private proposals/quotes to unrelated or anonymous users
        const visibleProposals = !currentUser
          ? []
          : r.authorId === currentUser.id
          ? r.proposals
          : r.proposals.filter((p) => p.talentId === currentUser.id);

        return {
          ...r,
          proposals: visibleProposals,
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
      { requests: items },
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
    const settings = await getAppSettings();

    // Atomic quota enforcement inside transaction (B-04)
    const txResult = await prisma.$transaction(async (tx) => {
      if (!isPaidPlan(user.plan)) {
        const pubCount = await tx.serviceRequest.count({ where: { authorId: user.id } });
        if (pubCount >= settings.freeMaxPublications) {
          return { quotaExceeded: true as const, pubCount };
        }
      }
      const created = await tx.serviceRequest.create({
        data: {
          authorId: user.id,
          kind: d.kind,
          title: d.title,
          category: d.category,
          description: d.description,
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
      return NextResponse.json(
        {
          code: "QUOTA_EXCEEDED",
          error: `Limite du Plan Gratuit atteinte (${txResult.pubCount}/${settings.freeMaxPublications} publications). Passez au Pass 1 000 FCFA (Particulier/Travailleur) ou 5 000 FCFA (Entreprise) pour publier en illimité.`,
        },
        { status: 402 }
      );
    }

    return NextResponse.json({ request: txResult.created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests error:", error);
    return NextResponse.json({ error: "Erreur lors de la publication" }, { status: 500 });
  }
}
