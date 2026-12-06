import crypto from "crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionCookie } from "@/lib/auth";
import {
  checkRateLimit,
  extractLast9Digits,
  formatCanonicalPhone,
  getClientIp,
  isValidSenegalOrIntlPhone,
  normalizePhoneDigits,
} from "@/lib/security";

const MAX_ATTEMPTS = 5;

const resetSchema = z.object({
  phone: z.string().trim().min(8, "Numéro de téléphone requis").max(30),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Le code doit contenir exactement 6 chiffres"),
  newPassword: z
    .string()
    .min(8, "Le nouveau mot de passe doit contenir au moins 8 caractères")
    .max(72, "Le mot de passe ne doit pas dépasser 72 caractères"),
  confirmPassword: z.string().min(8).max(72),
});

function safeCodeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`reset-ip:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de tentatives. Veuillez patienter avant de réessayer." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides" },
        { status: 400 }
      );
    }

    const { phone, code, newPassword, confirmPassword } = parsed.data;
    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: "Les deux mots de passe ne correspondent pas." },
        { status: 400 }
      );
    }

    if (!isValidSenegalOrIntlPhone(phone)) {
      return NextResponse.json({ error: "Numéro de téléphone invalide." }, { status: 400 });
    }

    const phoneDigits = normalizePhoneDigits(phone);
    const last9 = extractLast9Digits(phone);
    const canonicalPhone = formatCanonicalPhone(phone);

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: canonicalPhone },
          { phone },
          { phone: { endsWith: last9 } },
          { email: `${phoneDigits}@ligeyalma.sn` },
        ],
        isSuspended: false,
      },
      select: { id: true, fullName: true, isAdmin: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Code invalide ou expiré. Veuillez redemander un nouveau code." },
        { status: 400 }
      );
    }

    const resetRecord = await prisma.passwordResetCode.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!resetRecord || resetRecord.attempts >= MAX_ATTEMPTS) {
      return NextResponse.json(
        { error: "Code invalide, expiré ou bloqué. Demandez un nouveau code." },
        { status: 400 }
      );
    }

    if (!safeCodeEquals(resetRecord.code, code)) {
      await prisma.passwordResetCode.update({
        where: { id: resetRecord.id },
        data: { attempts: { increment: 1 } },
      });
      const remaining = Math.max(0, MAX_ATTEMPTS - (resetRecord.attempts + 1));
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Code incorrect (${remaining} essai${remaining > 1 ? "s" : ""} restant${remaining > 1 ? "s" : ""}).`
              : "Nombre maximal d'essais atteint. Veuillez demander un nouveau code.",
        },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.passwordResetCode.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
    ]);

    // Log the user directly into Ligéyalma so they enter the app right away
    await createSessionCookie(user.id);

    return NextResponse.json({
      ok: true,
      user: { id: user.id, fullName: user.fullName, isAdmin: user.isAdmin },
      message: "Mot de passe modifié avec succès ! Connexion en cours...",
    });
  } catch (error) {
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la réinitialisation du mot de passe." },
      { status: 500 }
    );
  }
}
