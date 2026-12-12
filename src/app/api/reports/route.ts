import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkMaintenanceBlock, checkRateLimit, getClientIp } from "@/lib/security";

const reportSchema = z
  .object({
    targetUserId: z.string().trim().min(1).max(64).optional(),
    requestId: z.string().trim().min(1).max(64).optional(),
    reasons: z
      .array(z.string().trim().min(2).max(120))
      .min(1, "Veuillez cocher au moins une raison de signalement.")
      .max(8),
    details: z.string().trim().max(500).optional().default(""),
  })
  .refine((d) => Boolean(d.targetUserId || d.requestId), {
    message: "Cible du signalement manquante.",
  });

export async function POST(req: Request) {
  try {
    const [user, body] = await Promise.all([getCurrentUser(), req.json().catch(() => null)]);
    if (!user) {
      return NextResponse.json(
        { error: "Connectez-vous pour envoyer un signalement." },
        { status: 401 }
      );
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`report:${user.id}:${getClientIp(req)}`, 15, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de signalements envoyés récemment. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de signalement invalides." },
        { status: 400 }
      );
    }

    const reasonText = parsed.data.reasons.join(", ");

    // Profile report (/utilisateurs/[id])
    if (parsed.data.targetUserId) {
      if (parsed.data.targetUserId === user.id) {
        return NextResponse.json(
          { error: "Vous ne pouvez pas signaler votre propre profil." },
          { status: 400 }
        );
      }
      const targetUser = await prisma.user.findUnique({
        where: { id: parsed.data.targetUserId },
        select: { id: true, isAdmin: true },
      });
      if (!targetUser) {
        return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
      }
      if (targetUser.isAdmin) {
        return NextResponse.json(
          { error: "Impossible de signaler un compte administrateur." },
          { status: 403 }
        );
      }

      const report = await prisma.userReport.upsert({
        where: {
          reportedUserId_reporterId: {
            reportedUserId: targetUser.id,
            reporterId: user.id,
          },
        },
        update: {
          reason: reasonText,
          details: parsed.data.details,
          status: "OPEN",
        },
        create: {
          reportedUserId: targetUser.id,
          reporterId: user.id,
          reason: reasonText,
          details: parsed.data.details,
          status: "OPEN",
        },
      });

      return NextResponse.json(
        {
          report: { id: report.id, status: report.status },
          message:
            "Signalement du profil transmis à l'administrateur Ligéyalma. Merci pour votre vigilance.",
        },
        { status: 201 }
      );
    }

    // Backwards-compatible listing report
    const requestId = parsed.data.requestId!;
    const targetReq = await prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: { id: true, authorId: true },
    });
    if (!targetReq) {
      return NextResponse.json({ error: "Publication introuvable." }, { status: 404 });
    }
    if (targetReq.authorId === user.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas signaler votre propre publication." },
        { status: 400 }
      );
    }

    const report = await prisma.listingReport.upsert({
      where: {
        requestId_reporterId: {
          requestId: targetReq.id,
          reporterId: user.id,
        },
      },
      update: {
        reason: reasonText,
        details: parsed.data.details,
        status: "OPEN",
      },
      create: {
        requestId: targetReq.id,
        reporterId: user.id,
        reason: reasonText,
        details: parsed.data.details,
        status: "OPEN",
      },
    });

    return NextResponse.json(
      {
        report: { id: report.id, status: report.status },
        message: "Signalement transmis à l'administrateur Ligéyalma. Merci pour votre vigilance.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'envoi du signalement." },
      { status: 500 }
    );
  }
}
