import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings } from "@/lib/quotas";
import { isAllowedAdminUser } from "@/lib/admin-guard";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!isAllowedAdminUser(user)) {
    return null;
  }
  return user;
}

export async function GET() {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "Accès refusé — Réservé uniquement à l'administrateur Ligéyalma." },
        { status: 403 }
      );
    }

    const [settings, users, requests, payments, totalMessages, totalProposals, totalReviews, totalFavorites] =
      await Promise.all([
        getAppSettings(),
        prisma.user.findMany({
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            avatarUrl: true,
            role: true,
            plan: true,
            region: true,
            department: true,
            city: true,
            neighborhood: true,
            isOnline: true,
            isVerified: true,
            isAdmin: true,
            isSuspended: true,
            createdAt: true,
            talentProfile: { select: { title: true, category: true, hourlyRate: true, ratingAvg: true } },
            recruiterProfile: { select: { companyName: true, companyType: true, sector: true } },
            _count: {
              select: {
                serviceRequests: true,
                proposals: true,
                sentMessages: true,
                payments: true,
              },
            },
          },
        }),
        prisma.serviceRequest.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            author: { select: { id: true, fullName: true, phone: true } },
            _count: { select: { proposals: true } },
          },
        }),
        prisma.payment.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            user: { select: { id: true, fullName: true, phone: true, region: true } },
          },
        }),
        prisma.message.count(),
        prisma.proposal.count(),
        prisma.review.count(),
        prisma.favorite.count(),
      ]);

    const completedPayments = payments.filter((p) => p.status === "COMPLETED");
    const totalRevenueFcfa = completedPayments.reduce((s, p) => s + p.amountFcfa, 0);

    // Region distribution
    const regionMap = new Map<string, number>();
    for (const u of users) {
      regionMap.set(u.region, (regionMap.get(u.region) || 0) + 1);
    }
    const usersByRegion = Array.from(regionMap.entries())
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count);

    // Domain distribution
    const domainMap = new Map<string, number>();
    for (const u of users) {
      const cat = u.talentProfile?.category;
      if (cat) domainMap.set(cat, (domainMap.get(cat) || 0) + 1);
    }
    const talentsByDomain = Array.from(domainMap.entries())
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count);

    // Revenue by provider & plan
    const providerMap = new Map<string, number>();
    const planRevMap = new Map<string, number>();
    for (const p of completedPayments) {
      providerMap.set(p.provider, (providerMap.get(p.provider) || 0) + p.amountFcfa);
      planRevMap.set(p.planCode, (planRevMap.get(p.planCode) || 0) + p.amountFcfa);
    }

    const overview = {
      totalUsers: users.length,
      onlineUsers: users.filter((u) => u.isOnline && !u.isSuspended).length,
      verifiedUsers: users.filter((u) => u.isVerified).length,
      suspendedUsers: users.filter((u) => u.isSuspended).length,
      bothRoleUsers: users.filter((u) => u.role === "BOTH").length,
      talentOnlyUsers: users.filter((u) => u.role === "TALENT").length,
      recruiterOnlyUsers: users.filter((u) => u.role === "RECRUITER").length,
      freePlanUsers: users.filter((u) => u.plan === "FREE").length,
      paidPlanUsers: users.filter((u) => u.plan !== "FREE").length,
      totalRequests: requests.length,
      openRequests: requests.filter((r) => r.status === "OPEN").length,
      totalProposals,
      totalMessages,
      totalReviews,
      totalFavorites,
      totalRevenueFcfa,
      completedPaymentsCount: completedPayments.length,
    };

    return NextResponse.json({
      overview,
      usersByRegion,
      talentsByDomain,
      revenueByProvider: Array.from(providerMap.entries()).map(([provider, amount]) => ({
        provider,
        amount,
      })),
      revenueByPlan: Array.from(planRevMap.entries()).map(([planCode, amount]) => ({
        planCode,
        amount,
      })),
      settings,
      users,
      requests,
      payments,
    });
  } catch (error) {
    console.error("GET /api/admin error:", error);
    return NextResponse.json({ error: "Erreur serveur admin" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }

    const body = (await req.json()) as {
      type: "settings" | "user" | "request" | "payment";
      id?: string;
      data: Record<string, unknown>;
    };

    if (body.type === "settings") {
      const d = body.data;
      const updated = await prisma.appSettings.upsert({
        where: { id: "default" },
        create: { id: "default" },
        update: {
          ...(typeof d.maintenanceMode === "boolean" ? { maintenanceMode: d.maintenanceMode } : {}),
          ...(typeof d.maintenanceMessage === "string"
            ? { maintenanceMessage: d.maintenanceMessage }
            : {}),
          ...(typeof d.allowRegistrations === "boolean"
            ? { allowRegistrations: d.allowRegistrations }
            : {}),
          ...(typeof d.requireGpsForOnline === "boolean"
            ? { requireGpsForOnline: d.requireGpsForOnline }
            : {}),
          ...(typeof d.globalAnnouncement === "string"
            ? { globalAnnouncement: d.globalAnnouncement }
            : {}),
          ...(typeof d.freeMaxMessages === "number"
            ? { freeMaxMessages: Math.max(0, d.freeMaxMessages) }
            : {}),
          ...(typeof d.freeMaxPublications === "number"
            ? { freeMaxPublications: Math.max(0, d.freeMaxPublications) }
            : {}),
          ...(typeof d.freeMaxProposals === "number"
            ? { freeMaxProposals: Math.max(0, d.freeMaxProposals) }
            : {}),
          ...(typeof d.freeMaxFavorites === "number"
            ? { freeMaxFavorites: Math.max(0, d.freeMaxFavorites) }
            : {}),
          ...(typeof d.priceTalentFcfa === "number"
            ? { priceTalentFcfa: Math.max(0, d.priceTalentFcfa) }
            : {}),
          ...(typeof d.priceParticulierFcfa === "number"
            ? { priceParticulierFcfa: Math.max(0, d.priceParticulierFcfa) }
            : {}),
          ...(typeof d.priceEntrepriseFcfa === "number"
            ? { priceEntrepriseFcfa: Math.max(0, d.priceEntrepriseFcfa) }
            : {}),
        },
      });
      return NextResponse.json({ settings: updated });
    }

    if (body.type === "user" && body.id) {
      const d = body.data;
      if (body.id === admin.id && d.isSuspended === true) {
        return NextResponse.json(
          { error: "Vous ne pouvez pas suspendre votre propre compte administrateur." },
          { status: 400 }
        );
      }
      const updated = await prisma.user.update({
        where: { id: body.id },
        data: {
          ...(typeof d.isVerified === "boolean" ? { isVerified: d.isVerified } : {}),
          ...(typeof d.isOnline === "boolean" ? { isOnline: d.isOnline } : {}),
          ...(typeof d.isSuspended === "boolean"
            ? { isSuspended: d.isSuspended, ...(d.isSuspended ? { isOnline: false } : {}) }
            : {}),
          ...(typeof d.plan === "string" ? { plan: d.plan } : {}),
          ...(typeof d.role === "string" ? { role: d.role } : {}),
        },
      });
      return NextResponse.json({ user: updated });
    }

    if (body.type === "request" && body.id) {
      const updated = await prisma.serviceRequest.update({
        where: { id: body.id },
        data: {
          ...(typeof body.data.status === "string" ? { status: body.data.status } : {}),
        },
      });
      return NextResponse.json({ request: updated });
    }

    if (body.type === "payment" && body.id) {
      const updated = await prisma.payment.update({
        where: { id: body.id },
        data: {
          ...(typeof body.data.status === "string" ? { status: body.data.status } : {}),
        },
      });
      if (body.data.status === "COMPLETED") {
        await prisma.user.update({
          where: { id: updated.userId },
          data: { plan: updated.planCode, isVerified: true },
        });
      }
      return NextResponse.json({ payment: updated });
    }

    return NextResponse.json({ error: "Action admin invalide" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/admin error:", error);
    return NextResponse.json({ error: "Erreur mise à jour admin" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const id = searchParams.get("id");

    if (!type || !id) {
      return NextResponse.json({ error: "Paramètres manquants" }, { status: 400 });
    }

    if (type === "user") {
      if (id === admin.id) {
        return NextResponse.json(
          { error: "Impossible de supprimer votre propre compte administrateur." },
          { status: 400 }
        );
      }
      await prisma.user.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }

    if (type === "request") {
      await prisma.serviceRequest.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Type non supporté" }, { status: 400 });
  } catch (error) {
    console.error("DELETE /api/admin error:", error);
    return NextResponse.json({ error: "Erreur suppression admin" }, { status: 500 });
  }
}
