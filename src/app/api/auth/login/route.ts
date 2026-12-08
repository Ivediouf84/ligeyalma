import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionCookie } from "@/lib/auth";
import { isAllowedAdminUser } from "@/lib/admin-guard";
import {
  checkRateLimit,
  extractLast9Digits,
  formatCanonicalPhone,
  getClientIp,
  normalizePhoneDigits,
} from "@/lib/security";

// Precomputed dummy bcrypt hash to equalize response time when account does not exist (M-05)
const DUMMY_BCRYPT_HASH =
  "$2a$10$CwTycUXWue0Thq9StjUM0uJ8g8l3sN3z4r5x7V0Z5Q2kY6H2N9W2e";

const loginSchema = z.object({
  email: z.string().trim().min(4, "Téléphone ou email requis").max(160),
  password: z.string().min(4, "Mot de passe trop court").max(72, "Mot de passe trop long"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides" },
        { status: 400 }
      );
    }

    const raw = parsed.data.email;
    const lower = raw.toLowerCase();
    const digits = normalizePhoneDigits(raw);
    const last9 = extractLast9Digits(raw);
    const ip = getClientIp(req);

    // Rate Limiting (H-05): max 8 attempts / 15 min per IP+identifier and 25 / 15 min per IP
    const rlAccount = checkRateLimit(`login:${ip}:${last9 || lower}`, 8, 15 * 60 * 1000);
    const rlIp = checkRateLimit(`login-ip:${ip}`, 25, 15 * 60 * 1000);
    if (!rlAccount.allowed || !rlIp.allowed) {
      const retry = Math.max(rlAccount.retryAfterSec, rlIp.retryAfterSec);
      return NextResponse.json(
        { error: "Trop de tentatives de connexion. Veuillez réessayer dans quelques minutes." },
        { status: 429, headers: { "Retry-After": String(retry) } }
      );
    }

    let user = await prisma.user.findUnique({
      where: { email: lower },
      include: { talentProfile: true, recruiterProfile: true },
    });

    // Deterministic lookup prioritizing exact canonical email/phone and original/admin accounts (H-04)
    if (!user && digits.length >= 9) {
      const canonicalFormatted = formatCanonicalPhone(raw);
      user = await prisma.user.findFirst({
        where: {
          OR: [
            { email: `${digits}@ligeyalma.sn` },
            { phone: canonicalFormatted },
            { phone: raw },
            { phone: { endsWith: last9 } },
          ],
        },
        orderBy: [{ isAdmin: "desc" }, { createdAt: "asc" }],
        include: { talentProfile: true, recruiterProfile: true },
      });
    }

    // Always run bcrypt.compare BEFORE checking isSuspended to prevent account enumeration & timing leaks (M-05)
    const hashToCompare = user ? user.passwordHash : DUMMY_BCRYPT_HASH;
    const valid = await bcrypt.compare(parsed.data.password, hashToCompare);

    if (!user || !valid) {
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

    await prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: new Date() },
    });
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
