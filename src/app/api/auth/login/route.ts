import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionCookie } from "@/lib/auth";
import { isAllowedAdminUser } from "@/lib/admin-guard";

const loginSchema = z.object({
  email: z.string().min(4, "Téléphone ou email requis"),
  password: z.string().min(4, "Mot de passe trop court"),
});

function normalizePhoneDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 9) return `221${digits}`;
  return digits;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Données invalides" },
        { status: 400 }
      );
    }

    const raw = parsed.data.email.trim();
    const lower = raw.toLowerCase();
    const digits = normalizePhoneDigits(raw);

    let user = await prisma.user.findUnique({
      where: { email: lower },
      include: { talentProfile: true, recruiterProfile: true },
    });

    if (!user && digits.length >= 9) {
      user = await prisma.user.findFirst({
        where: {
          OR: [
            { email: `${digits}@ligeyalma.sn` },
            { phone: raw },
            { phone: { contains: digits.slice(-9) } },
          ],
        },
        include: { talentProfile: true, recruiterProfile: true },
      });
    }

    if (!user) {
      return NextResponse.json(
        { error: "Numéro de téléphone / email ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: "Votre compte a été suspendu par l'administrateur Ligéyalma." },
        { status: 403 }
      );
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Numéro de téléphone / email ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    await createSessionCookie(user.id);
    const { passwordHash: _, ...safeUser } = user;
    return NextResponse.json({
      user: { ...safeUser, isAdmin: isAllowedAdminUser(user) },
    });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: "Erreur serveur lors de la connexion" }, { status: 500 });
  }
}
