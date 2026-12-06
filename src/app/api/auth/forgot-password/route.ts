import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  extractLast9Digits,
  formatCanonicalPhone,
  getClientIp,
  isValidSenegalOrIntlPhone,
  normalizePhoneDigits,
} from "@/lib/security";

const SUPPORT_WHATSAPP_NUMBER = "221782124456";
const CODE_TTL_MINUTES = 15;

const forgotSchema = z.object({
  phone: z.string().trim().min(8, "Numéro de téléphone requis").max(30),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipRl = checkRateLimit(`forgot-ip:${ip}`, 8, 15 * 60 * 1000);
    if (!ipRl.allowed) {
      return NextResponse.json(
        { error: "Trop de demandes. Veuillez réessayer dans quelques minutes." },
        { status: 429, headers: { "Retry-After": String(ipRl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Numéro invalide" },
        { status: 400 }
      );
    }

    const rawPhone = parsed.data.phone;
    if (!isValidSenegalOrIntlPhone(rawPhone)) {
      return NextResponse.json(
        { error: "Veuillez saisir un numéro de téléphone Sénégal valide (ex: +221 77 123 45 67)." },
        { status: 400 }
      );
    }

    const phoneDigits = normalizePhoneDigits(rawPhone);
    const last9 = extractLast9Digits(rawPhone);
    const canonicalPhone = formatCanonicalPhone(rawPhone);

    const phoneRl = checkRateLimit(`forgot-phone:${last9}`, 3, 15 * 60 * 1000);
    if (!phoneRl.allowed) {
      return NextResponse.json(
        { error: "Un code a déjà été demandé récemment pour ce numéro. Patientez quelques minutes." },
        { status: 429, headers: { "Retry-After": String(phoneRl.retryAfterSec) } }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: canonicalPhone },
          { phone: rawPhone },
          { phone: { endsWith: last9 } },
          { email: `${phoneDigits}@ligeyalma.sn` },
        ],
        isSuspended: false,
      },
      select: { id: true, phone: true, fullName: true },
    });

    if (user) {
      const code = String(crypto.randomInt(100000, 1000000));
      const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

      // Invalidate any previous unused codes for this user and create a fresh 6-digit code
      await prisma.$transaction([
        prisma.passwordResetCode.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        }),
        prisma.passwordResetCode.create({
          data: {
            userId: user.id,
            phone: user.phone || canonicalPhone,
            code,
            expiresAt,
          },
        }),
      ]);
    }

    const whatsappMessage = `Bonjour Ligéyalma, j'ai oublié mon mot de passe pour le numéro ${canonicalPhone}. Merci de m'envoyer mon code de réinitialisation gratuit.`;
    const supportWhatsappUrl = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
      whatsappMessage
    )}`;

    // Generic response (no account enumeration, code never exposed in public HTTP response)
    return NextResponse.json({
      ok: true,
      canonicalPhone,
      expiresMinutes: CODE_TTL_MINUTES,
      supportWhatsappUrl,
      message:
        "Votre demande de code à 6 chiffres est enregistrée (valable 15 minutes). Cliquez sur le bouton WhatsApp ci-dessous pour recevoir votre code gratuitement.",
    });
  } catch (error) {
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la demande de code. Veuillez réessayer." },
      { status: 500 }
    );
  }
}
