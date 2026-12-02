import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { haversineDistanceKm } from "@/lib/geo";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const category = searchParams.get("category") || "";
    const lat = parseFloat(searchParams.get("lat") || "14.6928");
    const lng = parseFloat(searchParams.get("lng") || "-17.4467");
    const radiusKm = parseFloat(searchParams.get("radiusKm") || "500");
    const mine = searchParams.get("mine") === "1";

    const currentUser = await getCurrentUser();

    const requests = await prisma.serviceRequest.findMany({
      where: mine && currentUser ? { authorId: currentUser.id } : undefined,
      orderBy: { createdAt: "desc" },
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
      .map((r) => ({
        ...r,
        distanceKm: haversineDistanceKm(lat, lng, r.lat, r.lng),
      }))
      .filter((r) => mine || r.distanceKm <= radiusKm);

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

    return NextResponse.json({ requests: items });
  } catch (error) {
    console.error("GET /api/requests error:", error);
    return NextResponse.json({ error: "Erreur chargement offres" }, { status: 500 });
  }
}

const createRequestSchema = z.object({
  title: z.string().min(5, "Titre requis (min. 5 caractères)"),
  category: z.string().min(2),
  description: z.string().min(15, "Décrivez le besoin (min. 15 caractères)"),
  city: z.string().min(2),
  neighborhood: z.string().min(2),
  lat: z.number(),
  lng: z.number(),
  budgetMin: z.number().min(1000),
  budgetMax: z.number().min(1000),
  urgency: z.string().default("Cette semaine"),
  contractType: z.string().default("Mission ponctuelle"),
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

    if (user.role === "TALENT") {
      return NextResponse.json(
        {
          error:
            "Votre compte est configuré en « Talent uniquement ». Vous ne pouvez pas publier d'offres ou de besoins en tant que recruteur.",
        },
        { status: 403 }
      );
    }

    if (!isPaidPlan(user.plan)) {
      const [settings, pubCount] = await Promise.all([
        getAppSettings(),
        prisma.serviceRequest.count({ where: { authorId: user.id } }),
      ]);
      if (pubCount >= settings.freeMaxPublications) {
        return NextResponse.json(
          {
            code: "QUOTA_EXCEEDED",
            error: `Limite du Plan Gratuit atteinte (${pubCount}/${settings.freeMaxPublications} publications). Passez au Pass 1 000 FCFA (Particulier/Travailleur) ou 5 000 FCFA (Entreprise) pour publier en illimité.`,
          },
          { status: 402 }
        );
      }
    }

    const body = await req.json();
    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Formulaire invalide" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.serviceRequest.create({
      data: {
        authorId: user.id,
        title: d.title.trim(),
        category: d.category,
        description: d.description.trim(),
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

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests error:", error);
    return NextResponse.json({ error: "Erreur lors de la publication" }, { status: 500 });
  }
}
