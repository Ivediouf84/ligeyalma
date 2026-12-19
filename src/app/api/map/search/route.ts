import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { haversineDistanceKm } from "@/lib/geo";
import { roundPublicCoord } from "@/lib/security";
import { isUserConnected } from "@/lib/presence";
import { normalizeSearchText } from "@/lib/trades";

function parseFiniteFloat(raw: string | null, fallback: number, min: number, max: number): number {
  const n = parseFloat(raw || "");
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function buildBoundingBox(lat: number, lng: number, radiusKm: number) {
  if (radiusKm >= 400) return {};
  const latDelta = radiusKm / 111.0 + 0.05;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const lngDelta = radiusKm / (111.0 * cosLat) + 0.05;
  return {
    lat: { gte: lat - latDelta, lte: lat + latDelta },
    lng: { gte: lng - lngDelta, lte: lng + lngDelta },
  };
}

function matchesSearchTokens(fields: (string | null | undefined)[], rawQuery: string): boolean {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) return true;
  const haystack = normalizeSearchText(fields.filter(Boolean).join(" "));
  if (!haystack) return false;
  if (haystack.includes(normQuery)) return true;

  const tokens = normQuery.split(" ").filter(Boolean);
  return tokens.every((tok) => {
    if (haystack.includes(tok)) return true;
    // Handle French plural trailing 's' / 'x' (e.g. "deboucheurs" -> "deboucheur")
    if (tok.length >= 4 && (tok.endsWith("s") || tok.endsWith("x"))) {
      return haystack.includes(tok.slice(0, -1));
    }
    return false;
  });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") === "recruiters" ? "recruiters" : "talents";
    const lat = parseFiniteFloat(searchParams.get("lat"), 14.6928, -90, 90);
    const lng = parseFiniteFloat(searchParams.get("lng"), -17.4467, -180, 180);
    const radiusKm = parseFiniteFloat(searchParams.get("radiusKm"), 20, 0.1, 1000);
    const q = (searchParams.get("q") || "").trim().slice(0, 100);
    const category = (searchParams.get("category") || "").trim().slice(0, 120);
    const trade = (searchParams.get("trade") || searchParams.get("skill") || "")
      .trim()
      .slice(0, 100);
    const recruiterId = (searchParams.get("recruiterId") || "").trim().slice(0, 64);
    const companyType = (searchParams.get("companyType") || "").slice(0, 80);
    const sort = searchParams.get("sort") || "distance";

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Inscrivez-vous ou connectez-vous pour accéder à la carte Ligéyalma." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const hasTradeFilter = Boolean(
      trade &&
        normalizeSearchText(trade) !== "tous les metiers" &&
        normalizeSearchText(trade) !== "toutes competences"
    );
    const hasCategoryFilter = Boolean(
      category && category !== "Tous les domaines" && category !== "Tous les métiers"
    );
    const hasCompanyTypeFilter = Boolean(companyType && companyType !== "Tous les types");
    const hasSearchFilter = Boolean(
      q || hasTradeFilter || hasCategoryFilter || recruiterId || hasCompanyTypeFilter
    );

    // When a specific trade, recruiter, or text query is searched, search across all Senegal
    // so people who didn't turn on GPS or sit outside a small radius are STILL found for the list!
    const bbox = hasSearchFilter ? {} : buildBoundingBox(lat, lng, radiusKm);
    const favPromise = prisma.favorite.findMany({
      where: { userId: currentUser.id },
      select: { targetId: true },
    });

    if (mode === "talents") {
      const [favs, users] = await Promise.all([
        favPromise,
        prisma.user.findMany({
          where: {
            role: { in: ["TALENT", "BOTH"] },
            talentProfile: { isNot: null },
            isSuspended: false,
            ...(hasSearchFilter ? {} : { isOnline: true, ...bbox }),
          },
          take: hasSearchFilter ? 500 : 300,
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            phone: true,
            region: true,
            department: true,
            city: true,
            neighborhood: true,
            lat: true,
            lng: true,
            isOnline: true,
            lastSeenAt: true,
            isVerified: true,
            plan: true,
            talentProfile: {
              select: {
                title: true,
                category: true,
                skills: true,
                bio: true,
                hourlyRate: true,
                experienceYears: true,
                availability: true,
                completedJobs: true,
                responseRate: true,
                ratingAvg: true,
                ratingCount: true,
                paymentMethods: true,
              },
            },
          },
        }),
      ]);
      const favoriteSet = new Set(favs.map((f) => f.targetId));

      let items = users
        .filter((u) => u.talentProfile)
        .map((u) => {
          const tp = u.talentProfile!;
          const distanceKm = haversineDistanceKm(lat, lng, u.lat, u.lng);
          const inRadius = distanceKm <= radiusKm;
          return {
            id: u.id,
            mode: "talent" as const,
            fullName: u.fullName,
            avatarUrl: u.avatarUrl,
            phone: currentUser ? u.phone : null,
            region: u.region,
            department: u.department,
            city: u.city,
            neighborhood: u.neighborhood,
            lat: currentUser ? u.lat : roundPublicCoord(u.lat),
            lng: currentUser ? u.lng : roundPublicCoord(u.lng),
            isOnline: u.isOnline,
            isConnected: isUserConnected(u.lastSeenAt),
            isVerified: u.isVerified,
            plan: u.plan,
            title: tp.title,
            category: tp.category,
            skills: tp.skills.split(",").map((s) => s.trim()).filter(Boolean),
            bio: tp.bio,
            hourlyRate: tp.hourlyRate,
            experienceYears: tp.experienceYears,
            availability: tp.availability,
            completedJobs: tp.completedJobs,
            responseRate: tp.responseRate,
            ratingAvg: tp.ratingAvg,
            ratingCount: tp.ratingCount,
            paymentMethods: tp.paymentMethods.split(",").map((s) => s.trim()),
            distanceKm,
            inRadius,
            isFavorite: favoriteSet.has(u.id),
          };
        });

      if (!hasSearchFilter) {
        // Par défaut (sans recherche active), afficher UNIQUEMENT les personnes avec GPS activé dans le rayon
        items = items.filter((item) => item.isOnline && item.inRadius);
      }

      if (hasCategoryFilter) {
        items = items.filter((item) => item.category === category);
      }
      if (hasTradeFilter) {
        items = items.filter((item) =>
          matchesSearchTokens([item.title, ...item.skills, item.category], trade)
        );
      }
      if (q) {
        items = items.filter((item) =>
          matchesSearchTokens(
            [
              item.fullName,
              item.title,
              item.category,
              item.region,
              item.city,
              item.neighborhood,
              ...item.skills,
            ],
            q
          )
        );
      }

      items.sort((a, b) => {
        if (hasSearchFilter) {
          // Prioritize GPS-active nearby matches first, then off-GPS / outer matches in the list
          const aScore = (a.isOnline && a.inRadius ? 2 : a.isOnline ? 1 : 0);
          const bScore = (b.isOnline && b.inRadius ? 2 : b.isOnline ? 1 : 0);
          if (aScore !== bScore) return bScore - aScore;
        }
        if (sort === "rating") {
          return b.ratingAvg - a.ratingAvg || a.distanceKm - b.distanceKm;
        }
        if (sort === "rate_asc") {
          return a.hourlyRate - b.hourlyRate;
        }
        return a.distanceKm - b.distanceKm;
      });

      const gpsActiveCount = items.filter((i) => i.isOnline).length;
      const gpsActiveOnMapCount = items.filter((i) => i.isOnline && i.inRadius).length;
      const offGpsCount = items.filter((i) => !i.isOnline || !i.inRadius).length;
      const connectedCount = items.filter((i) => i.isConnected).length;
      const avgRating =
        items.length > 0
          ? Math.round((items.reduce((s, i) => s + i.ratingAvg, 0) / items.length) * 10) / 10
          : 4.8;

      return NextResponse.json(
        {
          items,
          stats: {
            total: items.length,
            onlineCount: gpsActiveCount,
            gpsActiveCount,
            gpsActiveOnMapCount,
            offGpsCount,
            connectedCount,
            avgRating,
            responseRate: 98,
          },
        },
        { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } }
      );
    } else {
      const [favs, users, directoryUsers] = await Promise.all([
        favPromise,
        prisma.user.findMany({
          where: {
            role: { in: ["RECRUITER", "BOTH"] },
            recruiterProfile: { isNot: null },
            isSuspended: false,
            ...(hasSearchFilter ? {} : { isOnline: true, ...bbox }),
          },
          take: hasSearchFilter ? 500 : 300,
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            phone: true,
            region: true,
            department: true,
            city: true,
            neighborhood: true,
            lat: true,
            lng: true,
            isOnline: true,
            lastSeenAt: true,
            isVerified: true,
            plan: true,
            recruiterProfile: true,
            serviceRequests: { where: { status: "OPEN" }, select: { id: true, title: true } },
          },
        }),
        prisma.user.findMany({
          where: {
            role: { in: ["RECRUITER", "BOTH"] },
            recruiterProfile: { isNot: null },
            isSuspended: false,
          },
          take: 500,
          select: {
            id: true,
            fullName: true,
            city: true,
            isOnline: true,
            recruiterProfile: { select: { companyName: true, sector: true } },
          },
        }),
      ]);
      const favoriteSet = new Set(favs.map((f) => f.targetId));

      const recruiterDirectory = directoryUsers
        .map((r) => {
          const comp = r.recruiterProfile?.companyName?.trim() || "";
          const showComp =
            comp && comp.toLowerCase() !== r.fullName.trim().toLowerCase();
          return {
            id: r.id,
            fullName: r.fullName,
            companyName: comp,
            label: showComp ? `${r.fullName} — ${comp}` : r.fullName,
            city: r.city,
            sector: r.recruiterProfile?.sector || "",
            isOnline: r.isOnline,
          };
        })
        .sort((a, b) => a.label.localeCompare(b.label, "fr", { sensitivity: "base" }));

      let items = users
        .filter((u) => u.recruiterProfile)
        .map((u) => {
          const rp = u.recruiterProfile!;
          const distanceKm = haversineDistanceKm(lat, lng, u.lat, u.lng);
          const inRadius = distanceKm <= radiusKm;
          return {
            id: u.id,
            mode: "recruiter" as const,
            fullName: u.fullName,
            avatarUrl: u.avatarUrl,
            phone: currentUser ? u.phone : null,
            region: u.region,
            department: u.department,
            city: u.city,
            neighborhood: u.neighborhood,
            lat: currentUser ? u.lat : roundPublicCoord(u.lat),
            lng: currentUser ? u.lng : roundPublicCoord(u.lng),
            isOnline: u.isOnline,
            isConnected: isUserConnected(u.lastSeenAt),
            isVerified: u.isVerified,
            plan: u.plan,
            companyName: rp.companyName,
            companyType: rp.companyType,
            sector: rp.sector,
            description: rp.description,
            activeNeeds: Math.max(rp.activeNeeds, u.serviceRequests.length),
            openRequests: u.serviceRequests,
            responseRate: rp.responseRate,
            ratingAvg: rp.ratingAvg,
            ratingCount: rp.ratingCount,
            distanceKm,
            inRadius,
            isFavorite: favoriteSet.has(u.id),
          };
        });

      if (!hasSearchFilter) {
        // Par défaut (sans recherche active), afficher UNIQUEMENT les personnes avec GPS activé dans le rayon
        items = items.filter((item) => item.isOnline && item.inRadius);
      }

      if (recruiterId) {
        items = items.filter((item) => item.id === recruiterId);
      }
      if (hasCategoryFilter) {
        items = items.filter((item) => item.sector === category);
      }
      if (hasTradeFilter) {
        items = items.filter((item) =>
          matchesSearchTokens([item.sector, item.description, item.companyName], trade)
        );
      }
      if (hasCompanyTypeFilter) {
        items = items.filter((item) => item.companyType === companyType);
      }
      if (q) {
        items = items.filter((item) =>
          matchesSearchTokens(
            [
              item.fullName,
              item.companyName,
              item.sector,
              item.region,
              item.city,
              item.neighborhood,
              item.description,
            ],
            q
          )
        );
      }

      items.sort((a, b) => {
        if (hasSearchFilter) {
          const aScore = a.isOnline && a.inRadius ? 2 : a.isOnline ? 1 : 0;
          const bScore = b.isOnline && b.inRadius ? 2 : b.isOnline ? 1 : 0;
          if (aScore !== bScore) return bScore - aScore;
        }
        if (sort === "rating") {
          return b.ratingAvg - a.ratingAvg || a.distanceKm - b.distanceKm;
        }
        return a.distanceKm - b.distanceKm;
      });

      const gpsActiveCount = items.filter((i) => i.isOnline).length;
      const gpsActiveOnMapCount = items.filter((i) => i.isOnline && i.inRadius).length;
      const offGpsCount = items.filter((i) => !i.isOnline || !i.inRadius).length;
      const connectedCount = items.filter((i) => i.isConnected).length;
      const avgRating =
        items.length > 0
          ? Math.round((items.reduce((s, i) => s + i.ratingAvg, 0) / items.length) * 10) / 10
          : 4.7;

      return NextResponse.json(
        {
          items,
          recruiterDirectory,
          stats: {
            total: items.length,
            onlineCount: gpsActiveCount,
            gpsActiveCount,
            gpsActiveOnMapCount,
            offGpsCount,
            connectedCount,
            avgRating,
            responseRate: 98,
          },
        },
        { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } }
      );
    }
  } catch (error) {
    console.error("GET /api/map/search error:", error);
    return NextResponse.json({ error: "Erreur lors de la recherche carte" }, { status: 500 });
  }
}
