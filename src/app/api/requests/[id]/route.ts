import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, isPaidPlan } from "@/lib/quotas";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const request = await prisma.serviceRequest.findUnique({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            phone: true,
            city: true,
            neighborhood: true,
            isVerified: true,
            recruiterProfile: true,
          },
        },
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
    return NextResponse.json({ request });
  } catch (error) {
    console.error("GET /api/requests/[id] error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

const proposalSchema = z.object({
  proposedPrice: z.number().min(1000, "Montant FCFA requis"),
  deliveryDelay: z.string().min(2, "Délai requis"),
  message: z.string().min(10, "Présentez votre proposition (min. 10 caractères)"),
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

    if (user.role === "RECRUITER") {
      return NextResponse.json(
        {
          error:
            "Votre compte est configuré en « Recruteur uniquement ». Vous ne pouvez pas envoyer de devis ni proposer vos services comme talent.",
        },
        { status: 403 }
      );
    }

    if (!isPaidPlan(user.plan)) {
      const [settings, propCount] = await Promise.all([
        getAppSettings(),
        prisma.proposal.count({ where: { talentId: user.id } }),
      ]);
      if (propCount >= settings.freeMaxProposals) {
        return NextResponse.json(
          {
            code: "QUOTA_EXCEEDED",
            error: `Limite du Plan Gratuit atteinte (${propCount}/${settings.freeMaxProposals} devis). Activez votre Pass Chercheur de Travail (1 000 FCFA) pour répondre en illimité.`,
          },
          { status: 402 }
        );
      }
    }
    const { id } = await context.params;

    const existingReq = await prisma.serviceRequest.findUnique({ where: { id } });
    if (!existingReq) {
      return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
    }
    if (existingReq.authorId === user.id) {
      return NextResponse.json({ error: "Vous ne pouvez pas postuler à votre propre demande" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = proposalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message }, { status: 400 });
    }

    const proposal = await prisma.proposal.upsert({
      where: { requestId_talentId: { requestId: id, talentId: user.id } },
      update: {
        proposedPrice: parsed.data.proposedPrice,
        deliveryDelay: parsed.data.deliveryDelay.trim(),
        message: parsed.data.message.trim(),
        status: "PENDING",
      },
      create: {
        requestId: id,
        talentId: user.id,
        proposedPrice: parsed.data.proposedPrice,
        deliveryDelay: parsed.data.deliveryDelay.trim(),
        message: parsed.data.message.trim(),
      },
    });

    // Also notify author in messages
    await prisma.message.create({
      data: {
        senderId: user.id,
        receiverId: existingReq.authorId,
        content: `Nouveau devis pour "${existingReq.title}" : ${new Intl.NumberFormat("fr-SN").format(parsed.data.proposedPrice)} FCFA (${parsed.data.deliveryDelay}) — ${parsed.data.message.trim()}`,
      },
    });

    return NextResponse.json({ proposal }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests/[id] proposal error:", error);
    return NextResponse.json({ error: "Erreur lors de l'envoi du devis" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }
    const { id } = await context.params;
    const existingReq = await prisma.serviceRequest.findUnique({ where: { id } });
    if (!existingReq || existingReq.authorId !== user.id) {
      return NextResponse.json({ error: "Action non autorisée" }, { status: 403 });
    }

    const body = (await req.json()) as {
      proposalId?: string;
      action?: "ACCEPT" | "REJECT";
      status?: string;
    };

    if (body.proposalId && body.action) {
      const status = body.action === "ACCEPT" ? "ACCEPTED" : "REJECTED";
      const updated = await prisma.proposal.update({
        where: { id: body.proposalId },
        data: { status },
      });

      if (body.action === "ACCEPT") {
        await prisma.serviceRequest.update({
          where: { id },
          data: { status: "IN_PROGRESS" },
        });
        await prisma.message.create({
          data: {
            senderId: user.id,
            receiverId: updated.talentId,
            content: `Votre devis pour "${existingReq.title}" a été accepté ! Contactons-nous pour démarrer.`,
          },
        });
      }
      return NextResponse.json({ proposal: updated });
    }

    if (body.status) {
      const updatedReq = await prisma.serviceRequest.update({
        where: { id },
        data: { status: body.status },
      });
      return NextResponse.json({ request: updatedReq });
    }

    return NextResponse.json({ error: "Paramètres manquants" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/requests/[id] error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
