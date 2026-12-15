import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isAllowedAdminUser } from "@/lib/admin-guard";
import {
  formatCanonicalPhone,
  isValidSenegalOrIntlPhone,
  isValidUploadedImage,
} from "@/lib/security";
import {
  normalizeExternalHttpUrl,
  resolveLinkedUserId,
  talentOfDaySchema,
} from "@/lib/talent-of-day";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!isAllowedAdminUser(user) || !user) {
      return NextResponse.json(
        { error: "Action réservée aux administrateurs." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.talentOfTheDay.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Talent du Jour introuvable." }, { status: 404 });
    }

    const body = (await req.json()) as { action?: string } & Record<string, unknown>;
    const now = new Date();

    if (body.action === "republish") {
      // Republish this archived Talent du Jour and move any active one into Archive
      const updated = await prisma.$transaction(async (tx) => {
        await tx.talentOfTheDay.updateMany({
          where: { status: "ACTIVE", id: { not: id } },
          data: { status: "ARCHIVED", archivedAt: now },
        });
        return tx.talentOfTheDay.update({
          where: { id },
          data: { status: "ACTIVE", publishedAt: now, archivedAt: null },
        });
      });
      return NextResponse.json({ talent: updated });
    }

    if (body.action === "archive") {
      const updated = await prisma.talentOfTheDay.update({
        where: { id },
        data: { status: "ARCHIVED", archivedAt: now },
      });
      return NextResponse.json({ talent: updated });
    }

    // Default: edit fields
    const parsed = talentOfDaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (!isValidSenegalOrIntlPhone(d.contactPhone)) {
      return NextResponse.json({ error: "Numéro de contact invalide." }, { status: 400 });
    }
    if (d.photoUrl && !isValidUploadedImage(d.photoUrl)) {
      return NextResponse.json(
        { error: "Photo invalide ou trop lourde (max 1,5 Mo)." },
        { status: 400 }
      );
    }

    const tiktok = normalizeExternalHttpUrl(d.tiktokUrl);
    const youtube = normalizeExternalHttpUrl(d.youtubeUrl);
    const facebook = normalizeExternalHttpUrl(d.facebookUrl);
    const website = normalizeExternalHttpUrl(d.websiteUrl);
    if (!tiktok.valid || !youtube.valid || !facebook.valid || !website.valid) {
      return NextResponse.json(
        { error: "Un des liens saisis est invalide (https://...)." },
        { status: 400 }
      );
    }

    const resolvedLinkedUserId = await resolveLinkedUserId(d.linkedUserId, d.contactPhone);

    const updated = await prisma.talentOfTheDay.update({
      where: { id },
      data: {
        firstName: d.firstName,
        lastName: d.lastName,
        trade: d.trade,
        experience: d.experience,
        photoUrl: d.photoUrl === undefined ? existing.photoUrl : d.photoUrl || null,
        contactPhone: formatCanonicalPhone(d.contactPhone),
        linkedUserId: resolvedLinkedUserId,
        tiktokUrl: tiktok.value,
        youtubeUrl: youtube.value,
        facebookUrl: facebook.value,
        websiteUrl: website.value,
      },
    });

    return NextResponse.json({ talent: updated });
  } catch (error) {
    console.error("PATCH /api/talent-of-day/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!isAllowedAdminUser(user)) {
      return NextResponse.json(
        { error: "Action réservée aux administrateurs." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.talentOfTheDay.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Talent du Jour introuvable." }, { status: 404 });
    }

    await prisma.talentOfTheDay.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/talent-of-day/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression." },
      { status: 500 }
    );
  }
}
