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
      await prisma.talentProfile.upsert({
        where: { userId: user.id },
        update: body.talentProfile,
        create: {
          userId: user.id,
          ...body.talentProfile,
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
