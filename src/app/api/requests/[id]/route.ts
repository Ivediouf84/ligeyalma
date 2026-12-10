import { NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";
import {
  checkMaintenanceBlock,
  checkRateLimit,
  getClientIp,
  isValidUploadedImage,
} from "@/lib/security";
import { sendUserPushNotification } from "@/lib/web-push";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const currentUser = await getCurrentUser();

    const request = await prisma.serviceRequest.findFirst({
      where: { id, author: { isSuspended: false } },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            ...(currentUser ? { phone: true } : {}),
            city: true,
            neighborhood: true,
            isVerified: true,
            recruiterProfile: true,
          },
        },
        _count: { select: { proposals: true } },
        proposals: {
          orderBy: { createdAt: "desc" },
          include: {
            talent: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                neighborhood: true,
                isVerified: true,
                talentProfile: true,
              },
            },
          },
        },
      },
    });

    if (!request) {
      return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
    }

    // Privacy Fix (H-03): Only the request author sees all proposals; a talent only sees their own proposal
    const visibleProposals = !currentUser
      ? []
      : request.authorId === currentUser.id
      ? request.proposals
      : request.proposals.filter((p) => p.talentId === currentUser.id);

    return NextResponse.json({
      request: {
        ...request,
        proposals: visibleProposals,
      },
    });
  } catch (error) {
    console.error("GET /api/requests/[id] error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

const proposalSchema = z.object({
  proposedPrice: z.number().int().min(1000, "Montant FCFA requis").max(100_000_000),
  deliveryDelay: z.string().trim().min(2, "Délai requis").max(80),
  message: z.string().trim().min(10, "Présentez votre proposition (min. 10 caractères)").max(2000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Connectez-vous pour envoyer un devis" }, { status: 401 });
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`proposal:${user.id}:${getClientIp(req)}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de devis envoyés. Veuillez patienter quelques minutes." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    if (user.role === "RECRUITER") {
      return NextResponse.json(
        {
          error:
            "Votre compte est configuré en « Recruteur uniquement ». Vous ne pouvez pas envoyer de devis ni proposer vos services comme talent.",
        },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existingReq = await prisma.serviceRequest.findFirst({
      where: { id, author: { isSuspended: false } },
    });
    if (!existingReq) {
      return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
    }
    if (existingReq.authorId === user.id) {
      return NextResponse.json({ error: "Vous ne pouvez pas postuler à votre propre demande" }, { status: 400 });
    }
    if (existingReq.status !== "OPEN") {
      return NextResponse.json({ error: "Cette demande n'accepte plus de nouveaux devis." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = proposalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    // Atomic quota check + upsert inside transaction (prevents TOCTOU race condition B-04)
    const settings = await getAppSettings();
    const result = await prisma.$transaction(async (tx) => {
      const existingProposal = await tx.proposal.findUnique({
        where: { requestId_talentId: { requestId: id, talentId: user.id } },
      });

      if (!existingProposal && !isPaidPlan(user.plan)) {
        const propCount = await tx.proposal.count({ where: { talentId: user.id } });
        if (propCount >= settings.freeMaxProposals) {
          return {
            quotaExceeded: true as const,
            propCount,
          };
        }
      }

      const proposal = await tx.proposal.upsert({
        where: { requestId_talentId: { requestId: id, talentId: user.id } },
        update: {
          proposedPrice: parsed.data.proposedPrice,
          deliveryDelay: parsed.data.deliveryDelay,
          message: parsed.data.message,
          status: "PENDING",
        },
        create: {
          requestId: id,
          talentId: user.id,
          proposedPrice: parsed.data.proposedPrice,
          deliveryDelay: parsed.data.deliveryDelay,
          message: parsed.data.message,
        },
      });

      // Notify author in messages
      await tx.message.create({
        data: {
          senderId: user.id,
          receiverId: existingReq.authorId,
          content: `Nouveau devis pour "${existingReq.title}" : ${new Intl.NumberFormat("fr-SN").format(parsed.data.proposedPrice)} FCFA (${parsed.data.deliveryDelay}) — ${parsed.data.message}`,
        },
      });

      return { quotaExceeded: false as const, proposal };
    });

    if (result.quotaExceeded) {
      return NextResponse.json(
        {
          code: "QUOTA_EXCEEDED",
          error: `Limite du Plan Gratuit atteinte (${result.propCount}/${settings.freeMaxProposals} devis). Activez votre Pass Chercheur de Travail (1 000 FCFA) pour répondre en illimité.`,
        },
        { status: 402 }
      );
    }

    // Real-time Web Push notification to the author (even when app is closed!)
    const priceLabel = new Intl.NumberFormat("fr-SN").format(parsed.data.proposedPrice);
    after(async () => {
      await sendUserPushNotification({
        receiverId: existingReq.authorId,
        title: `Nouveau devis de ${user.fullName}`,
        body: `${priceLabel} FCFA (${parsed.data.deliveryDelay}) pour « ${existingReq.title} »`,
        url: `/offres?selected=${encodeURIComponent(id)}`,
        tag: `ligeyalma-proposal-${id}`,
      });
    });

    return NextResponse.json({ proposal: result.proposal }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests/[id] proposal error:", error);
    return NextResponse.json({ error: "Erreur lors de l'envoi du devis" }, { status: 500 });
  }
}

const patchRequestSchema = z.union([
  z.object({
    proposalId: z.string().min(1).max(64),
    action: z.enum(["ACCEPT", "REJECT"]),
  }),
  z.object({
    status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CLOSED"]),
  }),
  z.object({
    kind: z.enum(["BESOIN", "OFFRE"]).optional(),
    title: z.string().trim().min(5, "Titre requis (min. 5 caractères)").max(160),
    category: z.string().trim().min(2).max(120),
    description: z.string().trim().min(15, "Décrivez le détail (min. 15 caractères)").max(3000),
    imageUrl: z.string().nullable().optional(),
    city: z.string().trim().min(2).max(80),
    neighborhood: z.string().trim().min(2).max(120),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    budgetMin: z.number().int().min(0).max(100_000_000),
    budgetMax: z.number().int().min(0).max(100_000_000),
    urgency: z.string().trim().max(60),
    contractType: z.string().trim().max(60),
  }),
]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const { id } = await context.params;
    const existingReq = await prisma.serviceRequest.findUnique({ where: { id } });
    if (!existingReq || (existingReq.authorId !== user.id && !user.isAdmin)) {
      return NextResponse.json({ error: "Action non autorisée" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = patchRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Paramètres invalides" },
        { status: 400 }
      );
    }

    if ("proposalId" in parsed.data) {
      // IDOR Fix (H-01): Verify proposal strictly belongs to THIS service request `id`
      const targetProposal = await prisma.proposal.findFirst({
        where: { id: parsed.data.proposalId, requestId: id },
      });
      if (!targetProposal) {
        return NextResponse.json(
          { error: "Devis introuvable pour cette demande" },
          { status: 404 }
        );
      }

      const status = parsed.data.action === "ACCEPT" ? "ACCEPTED" : "REJECTED";
      const updated = await prisma.proposal.update({
        where: { id: targetProposal.id },
        data: { status },
      });

      if (parsed.data.action === "ACCEPT") {
        await Promise.all([
          prisma.serviceRequest.update({
            where: { id },
            data: { status: "IN_PROGRESS" },
          }),
          prisma.message.create({
            data: {
              senderId: user.id,
              receiverId: updated.talentId,
              content: `Votre devis pour "${existingReq.title}" a été accepté ! Contactons-nous pour démarrer.`,
            },
          }),
        ]);
      }

      // Push notification to the talent when their proposal is accepted or rejected
      const proposalAction = parsed.data.action;
      after(async () => {
        await sendUserPushNotification({
          receiverId: updated.talentId,
          title:
            proposalAction === "ACCEPT"
              ? `Devis accepté par ${user.fullName} !`
              : `Réponse à votre devis`,
          body:
            proposalAction === "ACCEPT"
              ? `Votre devis pour « ${existingReq.title} » a été accepté. Ouvrez la discussion pour démarrer !`
              : `Votre devis pour « ${existingReq.title} » n'a pas été retenu.`,
          url:
            proposalAction === "ACCEPT"
              ? `/messages?peerId=${encodeURIComponent(user.id)}`
              : `/offres?selected=${encodeURIComponent(id)}`,
          tag: `ligeyalma-proposal-reply-${updated.id}`,
        });
      });

      return NextResponse.json({ proposal: updated });
    }

    if ("title" in parsed.data) {
      const d = parsed.data;
      if (d.imageUrl && !isValidUploadedImage(d.imageUrl)) {
        return NextResponse.json(
          { error: "Image invalide ou trop lourde (formats JPG/PNG/WebP, moins de 1,5 Mo)." },
          { status: 400 }
        );
      }
      const updatedReq = await prisma.serviceRequest.update({
        where: { id },
        data: {
          ...(d.kind ? { kind: d.kind } : {}),
          title: d.title,
          category: d.category,
          description: d.description,
          ...(d.imageUrl !== undefined ? { imageUrl: d.imageUrl || null } : {}),
          city: d.city,
          neighborhood: d.neighborhood,
          lat: d.lat,
          lng: d.lng,
          budgetMin: d.budgetMin,
          budgetMax: Math.max(d.budgetMin, d.budgetMax),
          urgency: d.urgency,
          contractType: d.contractType,
        },
      });
      return NextResponse.json({ request: updatedReq });
    }

    const updatedReq = await prisma.serviceRequest.update({
      where: { id },
      data: { status: parsed.data.status },
    });
    return NextResponse.json({ request: updatedReq });
  } catch (error) {
    console.error("PATCH /api/requests/[id] error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const { id } = await context.params;
    const existingReq = await prisma.serviceRequest.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });
    if (!existingReq) {
      return NextResponse.json({ error: "Publication introuvable" }, { status: 404 });
    }
    if (existingReq.authorId !== user.id && !user.isAdmin) {
      return NextResponse.json(
        { error: "Vous ne pouvez supprimer que vos propres offres ou besoins." },
        { status: 403 }
      );
    }

    await prisma.serviceRequest.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/requests/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression de la publication" },
      { status: 500 }
    );
  }
}
