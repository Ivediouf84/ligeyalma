import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isAllowedAdminUser } from "@/lib/admin-guard";
import { isUserConnected } from "@/lib/presence";
import {
  checkMaintenanceBlock,
  checkRateLimit,
  formatCanonicalPhone,
  getClientIp,
  isValidSenegalOrIntlPhone,
  isValidUploadedImage,
} from "@/lib/security";
import {
  normalizeExternalHttpUrl,
  resolveLinkedUserId,
  talentOfDaySchema,
} from "@/lib/talent-of-day";

function serializeTalentRow(
  row: {
    id: string;
    firstName: string;
    lastName: string;
    trade: string;
    experience: string;
    photoUrl: string | null;
    contactPhone: string;
    linkedUserId: string | null;
    tiktokUrl: string;
    youtubeUrl: string;
    facebookUrl: string;
    websiteUrl: string;
    status: string;
    publishedAt: Date;
    archivedAt: Date | null;
    createdAt: Date;
    linkedUser: {
      id: string;
      fullName: string;
      avatarUrl: string | null;
      city: string;
      neighborhood: string;
      lastSeenAt: Date | null;
      isVerified: boolean;
      talentProfile: { title: string; ratingAvg: number } | null;
    } | null;
    likes: {
      userId: string;
      user: {
        id: string;
        fullName: string;
        avatarUrl: string | null;
        city: string;
      };
    }[];
  },
  currentUserId: string
) {
  const likedBy = row.likes.map((l) => l.user);
  const likedByMe = row.likes.some((l) => l.userId === currentUserId);
  const linkedUserSafe = row.linkedUser
    ? {
        id: row.linkedUser.id,
        fullName: row.linkedUser.fullName,
        avatarUrl: row.linkedUser.avatarUrl,
        city: row.linkedUser.city,
        neighborhood: row.linkedUser.neighborhood,
        isConnected: isUserConnected(row.linkedUser.lastSeenAt),
        isVerified: row.linkedUser.isVerified,
        talentProfile: row.linkedUser.talentProfile,
      }
    : null;

  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    trade: row.trade,
    experience: row.experience,
    photoUrl: row.photoUrl,
    contactPhone: row.contactPhone,
    linkedUserId: row.linkedUserId,
    linkedUser: linkedUserSafe,
    tiktokUrl: row.tiktokUrl,
    youtubeUrl: row.youtubeUrl,
    facebookUrl: row.facebookUrl,
    websiteUrl: row.websiteUrl,
    status: row.status,
    publishedAt: row.publishedAt,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    likesCount: likedBy.length,
    likedByMe,
    likedBy,
  };
}

const talentInclude = {
  linkedUser: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      city: true,
      neighborhood: true,
      lastSeenAt: true,
      isVerified: true,
      talentProfile: { select: { title: true, ratingAvg: true } },
    },
  },
  likes: {
    orderBy: { createdAt: "desc" as const },
    take: 100,
    select: {
      userId: true,
      user: {
        select: { id: true, fullName: true, avatarUrl: true, city: true },
      },
    },
  },
};

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Connectez-vous pour consulter le Talent du Jour." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const isAdmin = isAllowedAdminUser(user);

    const [activeRow, archivedRows, memberOptions] = await Promise.all([
      prisma.talentOfTheDay.findFirst({
        where: { status: "ACTIVE" },
        orderBy: { publishedAt: "desc" },
        include: talentInclude,
      }),
      isAdmin
        ? prisma.talentOfTheDay.findMany({
            where: { status: "ARCHIVED" },
            orderBy: [{ archivedAt: "desc" }, { createdAt: "desc" }],
            take: 100,
            include: talentInclude,
          })
        : Promise.resolve([]),
      isAdmin
        ? prisma.user.findMany({
            where: { isSuspended: false },
            orderBy: { fullName: "asc" },
            take: 400,
            select: {
              id: true,
              fullName: true,
              phone: true,
              city: true,
              talentProfile: { select: { title: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json(
      {
        isAdmin,
        active: activeRow ? serializeTalentRow(activeRow, user.id) : null,
        archived: isAdmin ? archivedRows.map((r) => serializeTalentRow(r, user.id)) : [],
        memberOptions: isAdmin
          ? memberOptions.map((m) => ({
              id: m.id,
              fullName: m.fullName,
              phone: m.phone || "",
              city: m.city,
              trade: m.talentProfile?.title || "",
            }))
          : [],
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("GET /api/talent-of-day error:", error);
    return NextResponse.json(
      { error: "Erreur chargement Talent du Jour." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!isAllowedAdminUser(user) || !user) {
      return NextResponse.json(
        { error: "Accès réservé uniquement aux administrateurs Ligéyalma." },
        { status: 403 }
      );
    }

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`talent-day:${user.id}:${getClientIp(req)}`, 40, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de publications récentes." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = talentOfDaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Formulaire invalide." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (!isValidSenegalOrIntlPhone(d.contactPhone)) {
      return NextResponse.json(
        { error: "Numéro de contact invalide (ex : 77 123 45 67)." },
        { status: 400 }
      );
    }
    if (d.photoUrl && !isValidUploadedImage(d.photoUrl)) {
      return NextResponse.json(
        { error: "Photo invalide ou trop lourde (JPEG/PNG/WebP, max 1,5 Mo)." },
        { status: 400 }
      );
    }

    const tiktok = normalizeExternalHttpUrl(d.tiktokUrl);
    const youtube = normalizeExternalHttpUrl(d.youtubeUrl);
    const facebook = normalizeExternalHttpUrl(d.facebookUrl);
    const website = normalizeExternalHttpUrl(d.websiteUrl);
    if (!tiktok.valid || !youtube.valid || !facebook.valid || !website.valid) {
      return NextResponse.json(
        {
          error:
            "Un des liens insérés est invalide (utilisez un lien complet ex: https://tiktok.com/...).",
        },
        { status: 400 }
      );
    }

    const formattedPhone = formatCanonicalPhone(d.contactPhone);
    const resolvedLinkedUserId = await resolveLinkedUserId(d.linkedUserId, d.contactPhone);
    const now = new Date();

    // Atomic: archive any currently active Talent du Jour, then publish the new one
    const created = await prisma.$transaction(async (tx) => {
      await tx.talentOfTheDay.updateMany({
        where: { status: "ACTIVE" },
        data: { status: "ARCHIVED", archivedAt: now },
      });

      return tx.talentOfTheDay.create({
        data: {
          firstName: d.firstName,
          lastName: d.lastName,
          trade: d.trade,
          experience: d.experience,
          photoUrl: d.photoUrl || null,
          contactPhone: formattedPhone,
          linkedUserId: resolvedLinkedUserId,
          tiktokUrl: tiktok.value,
          youtubeUrl: youtube.value,
          facebookUrl: facebook.value,
          websiteUrl: website.value,
          status: "ACTIVE",
          createdById: user.id,
          publishedAt: now,
        },
        include: talentInclude,
      });
    });

    return NextResponse.json(
      { talent: serializeTalentRow(created, user.id) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/talent-of-day error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la publication du Talent du Jour." },
      { status: 500 }
    );
  }
}
