import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ myRequests: [], myProposals: [] });
    }

    const [myRequests, myProposals] = await Promise.all([
      prisma.serviceRequest.findMany({
        where: { authorId: user.id },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          _count: { select: { proposals: true } },
        },
      }),
      prisma.proposal.findMany({
        where: { talentId: user.id },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          request: {
            select: {
              id: true,
              title: true,
              category: true,
              city: true,
              neighborhood: true,
              status: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({ myRequests, myProposals });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json({ error: "Erreur chargement activité profil" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const body = (await req.json()) as {
      fullName?: string;
      phone?: string;
      avatarUrl?: string;
      region?: string;
      department?: string;
      city?: string;
      neighborhood?: string;
      lat?: number;
      lng?: number;
      isOnline?: boolean;
      plan?: string;
      talentProfile?: {
        title: string;
        category: string;
        skills: string;
        bio: string;
        achievements?: string;
        portfolioImage1?: string | null;
        portfolioImage2?: string | null;
        experienceYears?: number;
        hourlyRate: number;
        radiusKm: number;
        availability: string;
      };
      recruiterProfile?: {
        companyName: string;
        companyType: string;
        sector: string;
        description: string;
      };
    };

    // Guard against oversized payloads (compressed images are ~20-120KB)
    const maxImgChars = 600_000;
    if (
      (body.avatarUrl && body.avatarUrl.length > maxImgChars) ||
      (body.talentProfile?.portfolioImage1 &&
        body.talentProfile.portfolioImage1.length > maxImgChars) ||
      (body.talentProfile?.portfolioImage2 &&
        body.talentProfile.portfolioImage2.length > maxImgChars)
    ) {
      return NextResponse.json(
        { error: "Image trop lourde. Veuillez réessayer avec une photo plus légère." },
        { status: 400 }
      );
    }

    if (body.isOnline === true && (typeof body.lat !== "number" || typeof body.lng !== "number")) {
      return NextResponse.json(
        { error: "La localisation GPS est obligatoire pour activer le statut Disponible." },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.fullName ? { fullName: body.fullName.trim() } : {}),
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
        ...(body.avatarUrl ? { avatarUrl: body.avatarUrl } : {}),
        ...(body.region ? { region: body.region } : {}),
        ...(body.department ? { department: body.department } : {}),
        ...(body.city ? { city: body.city } : {}),
        ...(body.neighborhood ? { neighborhood: body.neighborhood } : {}),
        ...(typeof body.lat === "number" ? { lat: body.lat } : {}),
        ...(typeof body.lng === "number" ? { lng: body.lng } : {}),
        ...(typeof body.isOnline === "boolean" ? { isOnline: body.isOnline } : {}),
        ...(body.plan ? { plan: body.plan } : {}),
      },
      include: { talentProfile: true, recruiterProfile: true },
    });

    if (body.talentProfile) {
      const tpData = {
        title: body.talentProfile.title,
        category: body.talentProfile.category,
        skills: body.talentProfile.skills,
        bio: body.talentProfile.bio,
        achievements: body.talentProfile.achievements ?? "",
        portfolioImage1: body.talentProfile.portfolioImage1 ?? null,
        portfolioImage2: body.talentProfile.portfolioImage2 ?? null,
        experienceYears: Math.max(0, Math.min(60, Number(body.talentProfile.experienceYears) || 0)),
        hourlyRate: Math.max(0, Number(body.talentProfile.hourlyRate) || 0),
        radiusKm: Math.max(1, Number(body.talentProfile.radiusKm) || 15),
        availability: body.talentProfile.availability || "Disponible maintenant",
      };
      await prisma.talentProfile.upsert({
        where: { userId: user.id },
        update: tpData,
        create: {
          userId: user.id,
          ...tpData,
        },
      });
    }

    if (body.recruiterProfile) {
      await prisma.recruiterProfile.upsert({
        where: { userId: user.id },
        update: body.recruiterProfile,
        create: {
          userId: user.id,
          ...body.recruiterProfile,
        },
      });
    }

    const fresh = await prisma.user.findUnique({
      where: { id: user.id },
      include: { talentProfile: true, recruiterProfile: true },
    });

    const { passwordHash: _, ...safeUser } = fresh ?? updated;
    return NextResponse.json({ user: safeUser });
  } catch (error) {
    console.error("PATCH /api/profile error:", error);
    return NextResponse.json({ error: "Erreur mise à jour profil" }, { status: 500 });
  }
}
