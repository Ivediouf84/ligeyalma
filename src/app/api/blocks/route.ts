import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/security";

export const ALLOWED_BLOCK_REASONS = [
  "Harcèlement",
  "Spam / Publicité non sollicitée",
  "Arnaque / Tentative de fraude",
  "Propos injurieux ou inappropriés",
  "Faux profil / Usurpation d'identité",
  "Autre",
] as const;

const blockSchema = z.object({
  blockedId: z.string().trim().min(1).max(64),
  reasons: z
    .array(z.string().trim().min(1).max(80))
    .min(1, "Veuillez cocher au moins une raison.")
    .max(6),
  details: z.string().trim().max(300).optional().default(""),
});

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Connectez-vous pour bloquer un utilisateur." }, { status: 401 });
    }

    const rl = checkRateLimit(`block:${user.id}:${getClientIp(req)}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop d'actions rapides. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = blockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides" },
        { status: 400 }
      );
    }

    const { blockedId, reasons, details } = parsed.data;
    if (blockedId === user.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas vous bloquer vous-même." },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id: blockedId },
      select: { id: true, isAdmin: true },
    });
    if (!target) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    const reasonText = reasons.join(", ").slice(0, 240);

    const record = await prisma.userBlock.upsert({
      where: {
        blockerId_blockedId: {
          blockerId: user.id,
          blockedId,
        },
      },
      create: {
        blockerId: user.id,
        blockedId,
        reason: reasonText,
        details: details || "",
      },
      update: {
        reason: reasonText,
        details: details || "",
      },
    });

    return NextResponse.json({ block: record }, { status: 201 });
  } catch (error) {
    console.error("POST /api/blocks error:", error);
    return NextResponse.json({ error: "Erreur lors du blocage." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const blockedId = (searchParams.get("blockedId") || "").trim();
    if (!blockedId) {
      return NextResponse.json({ error: "Identifiant requis." }, { status: 400 });
    }

    await prisma.userBlock.deleteMany({
      where: { blockerId: user.id, blockedId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/blocks error:", error);
    return NextResponse.json({ error: "Erreur lors du déblocage." }, { status: 500 });
  }
}
