import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, clearSessionCookie } from "@/lib/auth";
import {
  checkMaintenanceBlock,
  extractLast9Digits,
  formatCanonicalPhone,
  isValidSenegalOrIntlPhone,
  isValidUploadedImage,
  normalizePhoneDigits,
} from "@/lib/security";

// All talentProfile fields optional on PATCH so partial auto-saves (e.g. uploading/removing a photo)
// NEVER overwrite or wipe other saved fields!
const talentProfilePatchSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    category: z.string().trim().min(1).max(120).optional(),
    skills: z.string().trim().max(500).optional(),
    bio: z.string().trim().max(2000).optional(),
    achievements: z.string().trim().max(2500).optional(),
    portfolioImage1: z.string().nullable().optional(),
    portfolioImage2: z.string().nullable().optional(),
    experienceYears: z.coerce.number().int().min(0).max(60).optional(),
    hourlyRate: z.coerce.number().int().min(0).max(10_000_000).optional(),
    radiusKm: z.coerce.number().int().min(1).max(500).optional(),
    availability: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

const recruiterProfilePatchSchema = z
  .object({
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
  })
  .strict();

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
      return NextResponse.json({
        myRequests: [],
        myProposals: [],
        portfolioImage1: null,
        portfolioImage2: null,
      });
    }

    const [myRequests, myProposals, portfolio] = await Promise.all([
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
      prisma.talentProfile.findUnique({
        where: { userId: user.id },
        select: { portfolioImage1: true, portfolioImage2: true },
      }),
    ]);

    return NextResponse.json({
      myRequests,
      myProposals,
      portfolioImage1: portfolio?.portfolioImage1 ?? null,
      portfolioImage2: portfolio?.portfolioImage2 ?? null,
    });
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
      !isValidUploadedImage(body.talentProfile.portfolioImage1)
    ) {
      return NextResponse.json(
        { error: "Photo réalisation n°1 invalide. Utilisez une image JPEG, PNG ou WebP." },
        { status: 400 }
      );
    }
    if (
      body.talentProfile?.portfolioImage2 !== undefined &&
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
        ...(avatarChanged && body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl } : {}),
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

    // Enforce role separation (M-06) + partial update so existing photos/fields are NEVER lost!
    if (body.talentProfile && (user.role === "TALENT" || user.role === "BOTH")) {
      const tp = body.talentProfile;
      const updateData: Record<string, unknown> = {};
      if (tp.title !== undefined) updateData.title = tp.title;
      if (tp.category !== undefined) updateData.category = tp.category;
      if (tp.skills !== undefined) updateData.skills = tp.skills;
      if (tp.bio !== undefined) updateData.bio = tp.bio;
      if (tp.achievements !== undefined) updateData.achievements = tp.achievements;
      if (tp.portfolioImage1 !== undefined) updateData.portfolioImage1 = tp.portfolioImage1;
      if (tp.portfolioImage2 !== undefined) updateData.portfolioImage2 = tp.portfolioImage2;
      if (tp.experienceYears !== undefined) updateData.experienceYears = tp.experienceYears;
      if (tp.hourlyRate !== undefined) updateData.hourlyRate = tp.hourlyRate;
      if (tp.radiusKm !== undefined) updateData.radiusKm = tp.radiusKm;
      if (tp.availability !== undefined) updateData.availability = tp.availability;

      await prisma.talentProfile.upsert({
        where: { userId: user.id },
        update: updateData,
        create: {
          userId: user.id,
          title: tp.title || "Prestataire",
          category: tp.category || "Bâtiment, Construction & BTP",
          skills: tp.skills ?? "",
          bio: tp.bio ?? "",
          achievements: tp.achievements ?? "",
          portfolioImage1: tp.portfolioImage1 ?? null,
          portfolioImage2: tp.portfolioImage2 ?? null,
          experienceYears: tp.experienceYears ?? 0,
          hourlyRate: tp.hourlyRate ?? 0,
          radiusKm: tp.radiusKm ?? 15,
          availability: tp.availability || "Disponible maintenant",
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

const deleteAccountSchema = z.object({
  confirmText: z.string().trim(),
});

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Connectez-vous pour supprimer votre compte." }, { status: 401 });
    }

    if (user.isAdmin) {
      return NextResponse.json(
        { error: "Le compte Administrateur ne peut pas être supprimé depuis l'interface." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success || parsed.data.confirmText.toUpperCase() !== "SUPPRIMER") {
      return NextResponse.json(
        { error: "Veuillez taper exactement SUPPRIMER pour confirmer la suppression définitive." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: user.id } });
    await clearSessionCookie();

    return NextResponse.json({
      ok: true,
      message: "Votre compte et l'ensemble de vos données personnelles ont été supprimés définitivement.",
    });
  } catch (error) {
    console.error("DELETE /api/profile error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression du compte." },
      { status: 500 }
    );
  }
}
