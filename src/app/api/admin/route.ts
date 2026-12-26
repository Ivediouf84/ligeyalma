import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, invalidateAppSettingsCache } from "@/lib/quotas";
import { isAllowedAdminUser } from "@/lib/admin-guard";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!isAllowedAdminUser(user)) {
    return null;
  }
  return user;
}

const adminPatchSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("settings"),
    data: z.object({
      maintenanceMode: z.boolean().optional(),
      maintenanceMessage: z.string().trim().max(500).optional(),
      allowRegistrations: z.boolean().optional(),
      requireGpsForOnline: z.boolean().optional(),
      globalAnnouncement: z.string().trim().max(500).optional(),
      freeMaxMessages: z.number().int().min(0).max(10000).optional(),
      freeMaxPublications: z.number().int().min(0).max(10000).optional(),
      freeMaxProposals: z.number().int().min(0).max(10000).optional(),
      freeMaxFavorites: z.number().int().min(0).max(10000).optional(),
      priceTalentFcfa: z.number().int().min(0).max(10_000_000).optional(),
      priceParticulierFcfa: z.number().int().min(0).max(10_000_000).optional(),
      priceEntrepriseFcfa: z.number().int().min(0).max(10_000_000).optional(),
    }),
  }),
  z.object({
    type: z.literal("user"),
    id: z.string().min(1).max(64),
    data: z.object({
      isVerified: z.boolean().optional(),
      isOnline: z.boolean().optional(),
      isSuspended: z.boolean().optional(),
      plan: z.enum(["FREE", "TALENT_1000", "PARTICULIER_1000", "PASS_2000_5M", "ENTREPRISE_5000"]).optional(),
      role: z.enum(["TALENT", "RECRUITER", "BOTH"]).optional(),
    }),
  }),
  z.object({
    type: z.literal("request"),
    id: z.string().min(1).max(64),
    data: z.object({
      status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CLOSED"]),
    }),
  }),
  z.object({
    type: z.literal("payment"),
    id: z.string().min(1).max(64),
    data: z.object({
      status: z.enum(["PENDING", "COMPLETED", "REFUNDED"]),
    }),
  }),
  z.object({
    type: z.literal("report"),
    id: z.string().min(1).max(64),
    data: z.object({
      status: z.enum(["OPEN", "RESOLVED", "DISMISSED"]),
    }),
  }),
  z.object({
    type: z.literal("userReport"),
    id: z.string().min(1).max(64),
    data: z.object({
      status: z.enum(["OPEN", "RESOLVED", "DISMISSED"]),
    }),
  }),
]);

export async function GET() {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "Accès refusé — Réservé uniquement à l'administrateur Ligéyalma." },
        { status: 403 }
      );
    }

    const [
      settings,
      users,
      requests,
      payments,
      passwordResetCodes,
      reports,
      userReports,
      totalMessages,
      totalProposals,
      totalReviews,
      totalFavorites,
    ] = await Promise.all([
        getAppSettings(),
        prisma.user.findMany({
          orderBy: { createdAt: "desc" },
          take: 500,
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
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
          take: 300,
          include: {
            author: { select: { id: true, fullName: true, phone: true } },
            _count: { select: { proposals: true } },
          },
        }),
        prisma.payment.findMany({
          orderBy: { createdAt: "desc" },
          take: 300,
          include: {
            user: { select: { id: true, fullName: true, phone: true, region: true } },
          },
        }),
        prisma.passwordResetCode.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            user: { select: { id: true, fullName: true, phone: true, region: true } },
          },
        }),
        prisma.listingReport
          .findMany({
            orderBy: { createdAt: "desc" },
            take: 100,
            include: {
              reporter: { select: { id: true, fullName: true, phone: true } },
              request: {
                select: {
                  id: true,
                  kind: true,
                  title: true,
                  status: true,
                  author: { select: { id: true, fullName: true, phone: true } },
                },
              },
            },
          })
          .catch(() => []),
        prisma.userReport
          .findMany({
            orderBy: { createdAt: "desc" },
            take: 100,
            include: {
              reporter: { select: { id: true, fullName: true, phone: true } },
              reportedUser: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  city: true,
                  isSuspended: true,
                },
              },
            },
          })
          .catch(() => []),
        prisma.message.count(),
        prisma.proposal.count(),
        prisma.review.count(),
        prisma.favorite.count(),
      ]);

    const completedPayments = payments.filter((p) => p.status === "COMPLETED");
    const totalRevenueFcfa = completedPayments.reduce((s, p) => s + p.amountFcfa, 0);

    const regionMap = new Map<string, number>();
    for (const u of users) {
      regionMap.set(u.region, (regionMap.get(u.region) || 0) + 1);
    }
    const usersByRegion = Array.from(regionMap.entries())
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count);

    const domainMap = new Map<string, number>();
    for (const u of users) {
      const cat = u.talentProfile?.category;
      if (cat) domainMap.set(cat, (domainMap.get(cat) || 0) + 1);
    }
    const talentsByDomain = Array.from(domainMap.entries())
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count);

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

    return NextResponse.json(
      {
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
        passwordResetCodes,
        reports,
        userReports,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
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

    const rawBody = await req.json();
    const parsed = adminPatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Action admin invalide" },
        { status: 400 }
      );
    }

    const body = parsed.data;

    if (body.type === "settings") {
      const d = body.data;
      const updated = await prisma.appSettings.upsert({
        where: { id: "default" },
        create: { id: "default" },
        update: d,
      });
      invalidateAppSettingsCache();
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "UPDATE_SETTINGS", keys: Object.keys(d) });
      return NextResponse.json({ settings: updated });
    }

    if (body.type === "user") {
      const d = body.data;
      const target = await prisma.user.findUnique({
        where: { id: body.id },
        select: { id: true, isAdmin: true, phone: true, email: true },
      });
      if (!target) {
        return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
      }
      if ((body.id === admin.id || isAllowedAdminUser(target)) && d.isSuspended === true) {
        return NextResponse.json(
          { error: "Impossible de suspendre un compte administrateur autorisé." },
          { status: 400 }
        );
      }

      // Security Fix H-02: explicit `select` — NEVER return `passwordHash`!
      const updated = await prisma.user.update({
        where: { id: body.id },
        data: {
          ...(typeof d.isVerified === "boolean" ? { isVerified: d.isVerified } : {}),
          ...(typeof d.isOnline === "boolean" ? { isOnline: d.isOnline } : {}),
          ...(typeof d.isSuspended === "boolean"
            ? { isSuspended: d.isSuspended, ...(d.isSuspended ? { isOnline: false } : {}) }
            : {}),
          ...(d.plan ? { plan: d.plan } : {}),
          ...(d.role ? { role: d.role } : {}),
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          plan: true,
          region: true,
          city: true,
          isOnline: true,
          isVerified: true,
          isAdmin: true,
          isSuspended: true,
          createdAt: true,
        },
      });
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "UPDATE_USER", targetId: body.id, changes: d });
      return NextResponse.json({ user: updated });
    }

    if (body.type === "request") {
      const updated = await prisma.serviceRequest.update({
        where: { id: body.id },
        data: { status: body.data.status },
      });
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "UPDATE_REQUEST", targetId: body.id, status: body.data.status });
      return NextResponse.json({ request: updated });
    }

    if (body.type === "payment") {
      const updated = await prisma.payment.update({
        where: { id: body.id },
        data: { status: body.data.status },
      });
      if (body.data.status === "COMPLETED") {
        await prisma.user.update({
          where: { id: updated.userId },
          data: { plan: updated.planCode, isVerified: true },
        });
      }
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "UPDATE_PAYMENT", targetId: body.id, status: body.data.status });
      return NextResponse.json({ payment: updated });
    }

    if (body.type === "report") {
      const updated = await prisma.listingReport.update({
        where: { id: body.id },
        data: { status: body.data.status },
      });
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "UPDATE_REPORT", targetId: body.id, status: body.data.status });
      return NextResponse.json({ report: updated });
    }

    if (body.type === "userReport") {
      const updated = await prisma.userReport.update({
        where: { id: body.id },
        data: { status: body.data.status },
      });
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "UPDATE_USER_REPORT", targetId: body.id, status: body.data.status });
      return NextResponse.json({ userReport: updated });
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
      const target = await prisma.user.findUnique({
        where: { id },
        select: { id: true, isAdmin: true, phone: true, email: true },
      });
      if (!target) {
        return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
      }
      if (id === admin.id || isAllowedAdminUser(target)) {
        return NextResponse.json(
          { error: "Impossible de supprimer un compte administrateur autorisé." },
          { status: 400 }
        );
      }
      await prisma.user.delete({ where: { id } });
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "DELETE_USER", targetId: id });
      return NextResponse.json({ ok: true });
    }

    if (type === "request") {
      await prisma.serviceRequest.delete({ where: { id } });
      console.info("[ADMIN_AUDIT]", { actor: admin.id, action: "DELETE_REQUEST", targetId: id });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Type non supporté" }, { status: 400 });
  } catch (error) {
    console.error("DELETE /api/admin error:", error);
    return NextResponse.json({ error: "Erreur suppression admin" }, { status: 500 });
  }
}
