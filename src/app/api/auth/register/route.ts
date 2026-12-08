import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionCookie } from "@/lib/auth";
import { TRADE_DOMAINS } from "@/lib/trades";
import { getAppSettings } from "@/lib/quotas";
import {
  checkRateLimit,
  extractLast9Digits,
  formatCanonicalPhone,
  getClientIp,
  isValidSenegalOrIntlPhone,
  makeSafeInitialsAvatar,
  normalizePhoneDigits,
} from "@/lib/security";

function inferDomain(jobTitle: string, provided?: string): string {
  if (provided) return provided;
  const q = jobTitle.toLowerCase();
  for (const dom of TRADE_DOMAINS) {
    if (dom.trades.some((t) => t.toLowerCase().includes(q) || q.includes(t.toLowerCase().split(" ")[0]))) {
      return dom.name;
    }
  }
  return "Bâtiment, Construction & BTP";
}

const registerSchema = z.object({
  firstName: z.string().trim().min(2, "Prénom requis").max(60),
  lastName: z.string().trim().min(2, "Nom requis").max(60),
  phone: z.string().trim().min(8, "Numéro de téléphone Sénégal requis").max(30),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères")
    .max(72, "Le mot de passe ne doit pas dépasser 72 caractères"),
  confirmPassword: z.string().min(8, "Veuillez confirmer votre mot de passe").max(72),
  role: z.enum(["TALENT", "RECRUITER", "BOTH"]).default("BOTH"),
  region: z.string().trim().max(80).default("Dakar"),
  department: z.string().trim().max(80).default("Dakar-Plateau"),
  city: z.string().trim().max(80).default("Dakar-Plateau"),
  neighborhood: z.string().trim().max(120).default("Plateau Centre"),
  lat: z.number().min(-90).max(90).default(14.6928),
  lng: z.number().min(-180).max(180).default(-17.4467),
  jobTitle: z.string().trim().min(2, "Métier requis").max(120),
  category: z.string().trim().max(120).optional(),
  companyName: z.string().trim().max(120).optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, 5, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de tentatives d'inscription. Veuillez réessayer dans une heure." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const settings = await getAppSettings();
    if (settings.maintenanceMode) {
      return NextResponse.json(
        { error: settings.maintenanceMessage || "Maintenance en cours sur Ligéyalma." },
        { status: 503 }
      );
    }
    if (!settings.allowRegistrations) {
      return NextResponse.json(
        { error: "Les nouvelles inscriptions sont temporairement suspendues par l'administrateur." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.password !== d.confirmPassword) {
      return NextResponse.json(
        { error: "Les mots de passe ne correspondent pas." },
        { status: 400 }
      );
    }

    if (!isValidSenegalOrIntlPhone(d.phone)) {
      return NextResponse.json(
        { error: "Numéro de téléphone invalide." },
        { status: 400 }
      );
    }

    // Canonical phone normalization & strict anti-duplicate / anti-shadowing check (H-04)
    const phoneDigits = normalizePhoneDigits(d.phone);
    const last9 = extractLast9Digits(d.phone);
    const canonicalPhone = formatCanonicalPhone(d.phone);
    const internalEmail = `${phoneDigits}@ligeyalma.sn`;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: internalEmail },
          { phone: canonicalPhone },
          { phone: d.phone },
          { phone: { endsWith: last9 } },
        ],
      },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Un compte existe déjà avec ce numéro de téléphone." },
        { status: 409 }
      );
    }

    const fullName = `${d.firstName} ${d.lastName}`;
    const resolvedCategory = inferDomain(d.jobTitle, d.category);
    const passwordHash = await bcrypt.hash(d.password, 10);

    const user = await prisma.user.create({
      data: {
        email: internalEmail,
        passwordHash,
        fullName,
        phone: canonicalPhone,
        avatarUrl: makeSafeInitialsAvatar(d.firstName, d.lastName),
        role: d.role,
        plan: "FREE",
        region: d.region,
        department: d.department,
        city: d.city,
        neighborhood: d.neighborhood,
        lat: d.lat,
        lng: d.lng,
        isOnline: false, // Must activate GPS via Disponible toggle
        lastSeenAt: new Date(),
        isVerified: false, // Security Fix (M-05): Verified badge granted by Admin / validated payment
        ...(d.role === "TALENT" || d.role === "BOTH"
          ? {
              talentProfile: {
                create: {
                  title: d.jobTitle,
                  category: resolvedCategory,
                  skills: d.jobTitle,
                  bio: `${d.jobTitle} basé(e) à ${d.region} (${d.city}). Disponible sur Ligéyalma.`,
                  hourlyRate: 0,
                  experienceYears: 2,
                  radiusKm: 15,
                  availability: "Disponible sur demande",
                },
              },
            }
          : {}),
        ...(d.role === "RECRUITER" || d.role === "BOTH"
          ? {
              recruiterProfile: {
                create: {
                  companyName: d.companyName || `${fullName} (Particulier)`,
                  companyType: d.companyName ? "PME" : "Particulier",
                  sector: resolvedCategory,
                  description: `Compte basé à ${d.region} (${d.city}) sur Ligéyalma.`,
                },
              },
            }
          : {}),
      },
      include: {
        talentProfile: true,
        recruiterProfile: true,
      },
    });

    await createSessionCookie(user.id);
    const { passwordHash: _, ...safeUser } = user;
    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json({ error: "Erreur lors de l'inscription" }, { status: 500 });
  }
}
