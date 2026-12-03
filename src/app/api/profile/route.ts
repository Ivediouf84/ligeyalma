import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  checkMaintenanceBlock,
  extractLast9Digits,
  formatCanonicalPhone,
  isValidSenegalOrIntlPhone,
  isValidUploadedImage,
  normalizePhoneDigits,
} from "@/lib/security";

const talentProfilePatchSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(120),
  skills: z.string().trim().max(500),
  bio: z.string().trim().max(2000),
  achievements: z.string().trim().max(2500).optional(),
  portfolioImage1: z.string().nullable().optional(),
  portfolioImage2: z.string().nullable().optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  hourlyRate: z.coerce.number().int().min(0).max(10_000_000),
  radiusKm: z.coerce.number().int().min(1).max(500),
  availability: z.string().trim().min(2).max(100),
});

const recruiterProfilePatchSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  companyType: z.enum([
    "Particulier",
    "PME",
    "Grande Entreprise",
    "Agence RH",
    "Startup",
    "Association",
  ]),
  sector: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000),
});

// Explicitly excludes `plan`, `isAdmin`, `isVerified`, `isSuspended`, `role` (prevents Mass Assignment C-01)
const profilePatchSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().max(30).optional(),
    avatarUrl: z.string().nullable().optional(),
    region: z.string().trim().min(2).max(80).optional(),
    department: z.string().trim().min(2).max(80).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    neighborhood: z.string().trim().min(2).max(120).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    isOnline: z.boolean().optional(),
    talentProfile: talentProfilePatchSchema.optional(),
    recruiterProfile: recruiterProfilePatchSchema.optional(),
  })
  .strict();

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

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rawBody = await req.json();
    // Strip harmless client keys if undefined, reject disallowed privileged fields via strict()
    const parsed = profilePatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de profil invalides" },
        { status: 400 }
      );
    }

    const body = parsed.data;

    // Strict MIME/size validation for newly uploaded images (allows unchanged existing SVG initials avatar)
    const avatarChanged =
      body.avatarUrl !== undefined && body.avatarUrl !== user.avatarUrl;
    if (avatarChanged && !isValidUploadedImage(body.avatarUrl)) {
      return NextResponse.json(
        { error: "Photo de profil invalide. Utilisez une image JPEG, PNG ou WebP (max 600 Ko)." },
        { status: 400 }
      );
    }
    if (
      body.talentProfile?.portfolioImage1 !== undefined &&
      body.talentProfile.portfolioImage1 !== user.talentProfile?.portfolioImage1 &&
      !isValidUploadedImage(body.talentProfile.portfolioImage1)
    ) {
      return NextResponse.json(
        { error: "Photo réalisation n°1 invalide. Utilisez une image JPEG, PNG ou WebP." },
        { status: 400 }
      );
    }
    if (
      body.talentProfile?.portfolioImage2 !== undefined &&
      body.talentProfile.portfolioImage2 !== user.talentProfile?.portfolioImage2 &&
      !isValidUploadedImage(body.talentProfile.portfolioImage2)
    ) {
      return NextResponse.json(
        { error: "Photo réalisation n°2 invalide. Utilisez une image JPEG, PNG ou WebP." },
        { status: 400 }
      );
    }

    if (body.isOnline === true && (typeof body.lat !== "number" || typeof body.lng !== "number")) {
      return NextResponse.json(
        { error: "La localisation GPS est obligatoire pour activer le statut Disponible." },
        { status: 400 }
      );
    }

    // Prevent phone spoofing & login shadowing (H-04)
    let canonicalPhoneUpdate: string | undefined;
    if (body.phone !== undefined && body.phone.trim() !== "" && body.phone !== user.phone) {
      if (!isValidSenegalOrIntlPhone(body.phone)) {
        return NextResponse.json(
          { error: "Numéro de téléphone invalide." },
          { status: 400 }
        );
      }
      const digits = normalizePhoneDigits(body.phone);
      const last9 = extractLast9Digits(body.phone);
      const formatted = formatCanonicalPhone(body.phone);

      const conflict = await prisma.user.findFirst({
        where: {
          id: { not: user.id },
          OR: [
            { email: `${digits}@ligeyalma.sn` },
            { phone: formatted },
            { phone: body.phone.trim() },
            { phone: { endsWith: last9 } },
          ],
        },
        select: { id: true },
      });
      if (conflict) {
        return NextResponse.json(
          { error: "Ce numéro de téléphone est déjà associé à un autre compte." },
          { status: 409 }
        );
      }
      canonicalPhoneUpdate = formatted;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.fullName ? { fullName: body.fullName } : {}),
        ...(canonicalPhoneUpdate ? { phone: canonicalPhoneUpdate } : {}),
        ...(avatarChanged && body.avatarUrl ? { avatarUrl: body.avatarUrl } : {}),
        ...(body.region ? { region: body.region } : {}),
        ...(body.department ? { department: body.department } : {}),
        ...(body.city ? { city: body.city } : {}),
        ...(body.neighborhood ? { neighborhood: body.neighborhood } : {}),
        ...(typeof body.lat === "number" ? { lat: body.lat } : {}),
        ...(typeof body.lng === "number" ? { lng: body.lng } : {}),
        ...(typeof body.isOnline === "boolean" ? { isOnline: body.isOnline } : {}),
      },
      include: { talentProfile: true, recruiterProfile: true },
    });

    // Enforce role separation (M-06)
    if (body.talentProfile && (user.role === "TALENT" || user.role === "BOTH")) {
      const tpData = {
        title: body.talentProfile.title,
        category: body.talentProfile.category,
        skills: body.talentProfile.skills,
        bio: body.talentProfile.bio,
        achievements: body.talentProfile.achievements ?? "",
        portfolioImage1: body.talentProfile.portfolioImage1 ?? null,
        portfolioImage2: body.talentProfile.portfolioImage2 ?? null,
        experienceYears: body.talentProfile.experienceYears ?? 0,
        hourlyRate: body.talentProfile.hourlyRate,
        radiusKm: body.talentProfile.radiusKm,
        availability: body.talentProfile.availability,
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

    if (body.recruiterProfile && (user.role === "RECRUITER" || user.role === "BOTH")) {
      const rpData = {
        companyName: body.recruiterProfile.companyName,
        companyType: body.recruiterProfile.companyType,
        sector: body.recruiterProfile.sector,
        description: body.recruiterProfile.description,
      };
      await prisma.recruiterProfile.upsert({
        where: { userId: user.id },
        update: rpData,
        create: {
          userId: user.id,
          ...rpData,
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
