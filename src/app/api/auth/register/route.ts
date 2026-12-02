import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionCookie } from "@/lib/auth";
import { TRADE_DOMAINS } from "@/lib/trades";
import { getAppSettings } from "@/lib/quotas";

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
  firstName: z.string().min(2, "Prénom requis"),
  lastName: z.string().min(2, "Nom requis"),
  phone: z.string().min(8, "Numéro de téléphone Sénégal requis"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
  confirmPassword: z.string().min(6, "Veuillez confirmer votre mot de passe"),
  role: z.enum(["TALENT", "RECRUITER", "BOTH"]).default("BOTH"),
  region: z.string().default("Dakar"),
  department: z.string().default("Dakar-Plateau"),
  city: z.string().default("Dakar-Plateau"),
  neighborhood: z.string().default("Plateau Centre"),
  lat: z.number().default(14.6928),
  lng: z.number().default(-17.4467),
  jobTitle: z.string().min(2, "Métier requis"),
  category: z.string().optional(),
  companyName: z.string().optional(),
});

function normalizePhoneDigits(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 9) return `221${digits}`;
  return digits;
}

function makeInitialsAvatar(firstName: string, lastName: string) {
  const initials = ((firstName[0] || "L") + (lastName[0] || "")).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="#15803d"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="46" fill="#ffffff">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function POST(req: Request) {
  try {
    const settings = await getAppSettings();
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
        { error: parsed.error.errors[0]?.message || "Données invalides" },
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

    const phoneDigits = normalizePhoneDigits(d.phone);
    if (phoneDigits.length < 9) {
      return NextResponse.json(
        { error: "Numéro de téléphone invalide." },
        { status: 400 }
      );
    }

    const internalEmail = `${phoneDigits}@ligeyalma.sn`;
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: internalEmail }, { phone: d.phone.trim() }],
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Un compte existe déjà avec ce numéro de téléphone." },
        { status: 409 }
      );
    }

    const fullName = `${d.firstName.trim()} ${d.lastName.trim()}`;
    const resolvedCategory = inferDomain(d.jobTitle.trim(), d.category);
    const passwordHash = await bcrypt.hash(d.password, 10);

    const user = await prisma.user.create({
      data: {
        email: internalEmail,
        passwordHash,
        fullName,
        phone: d.phone.trim(),
        avatarUrl: makeInitialsAvatar(d.firstName.trim(), d.lastName.trim()),
        role: d.role,
        plan: "FREE",
        region: d.region,
        department: d.department,
        city: d.city,
        neighborhood: d.neighborhood,
        lat: d.lat,
        lng: d.lng,
        isOnline: false, // Must activate GPS via Disponible toggle
        isVerified: true,
        ...(d.role === "TALENT" || d.role === "BOTH"
          ? {
              talentProfile: {
                create: {
                  title: d.jobTitle.trim(),
                  category: resolvedCategory,
                  skills: d.jobTitle.trim(),
                  bio: `${d.jobTitle.trim()} basé(e) à ${d.region} (${d.city}). Disponible sur Ligéyalma.`,
                  hourlyRate: 5000,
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
                  companyName: d.companyName?.trim() || `${fullName} (Particulier)`,
                  companyType: d.companyName?.trim() ? "PME" : "Particulier",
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
