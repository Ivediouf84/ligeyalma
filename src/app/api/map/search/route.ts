import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { haversineDistanceKm } from "@/lib/geo";
import { roundPublicCoord } from "@/lib/security";
import { isUserConnected } from "@/lib/presence";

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

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") === "recruiters" ? "recruiters" : "talents";
    const lat = parseFiniteFloat(searchParams.get("lat"), 14.6928, -90, 90);
    const lng = parseFiniteFloat(searchParams.get("lng"), -17.4467, -180, 180);
    const radiusKm = parseFiniteFloat(searchParams.get("radiusKm"), 20, 0.1, 1000);
    const q = (searchParams.get("q") || "").trim().slice(0, 100).toLowerCase();
    const category = (searchParams.get("category") || "").slice(0, 120);
    const trade = (searchParams.get("trade") || searchParams.get("skill") || "")
      .trim()
      .slice(0, 100)
      .toLowerCase();
    const companyType = (searchParams.get("companyType") || "").slice(0, 80);
    const sort = searchParams.get("sort") || "distance";

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Inscrivez-vous ou connectez-vous pour accéder à la carte Ligéyalma." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }
    const bbox = buildBoundingBox(lat, lng, radiusKm);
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
            ...bbox,
          },
          take: 300,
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
          return {
            id: u.id,
            mode: "talent" as const,
            fullName: u.fullName,
            avatarUrl: u.avatarUrl,
            // Privacy Fix (H-03): never expose raw phone or exact home GPS to unauthenticated scrapers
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
            isFavorite: favoriteSet.has(u.id),
          };
        })
        .filter((item) => item.distanceKm <= radiusKm);

      if (category && category !== "Tous les domaines" && category !== "Tous les métiers") {
        items = items.filter((item) => item.category === category);
      }
      if (trade && trade !== "tous les métiers" && trade !== "toutes compétences") {
        items = items.filter(
          (item) =>
            item.title.toLowerCase().includes(trade) ||
            item.skills.some((s) => s.toLowerCase().includes(trade))
        );
      }
      if (q) {
        items = items.filter(
          (item) =>
            item.fullName.toLowerCase().includes(q) ||
            item.title.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.region.toLowerCase().includes(q) ||
            item.city.toLowerCase().includes(q) ||
            item.neighborhood.toLowerCase().includes(q) ||
            item.skills.some((s) => s.toLowerCase().includes(q))
        );
      }

      if (sort === "rating") {
        items.sort((a, b) => b.ratingAvg - a.ratingAvg || a.distanceKm - b.distanceKm);
      } else if (sort === "rate_asc") {
        items.sort((a, b) => a.hourlyRate - b.hourlyRate);
      } else {
        items.sort((a, b) => a.distanceKm - b.distanceKm);
      }

      const gpsActiveCount = items.filter((i) => i.isOnline).length;
      const connectedCount = items.filter((i) => i.isConnected).length;
      const avgRating =
        items.length > 0
          ? Math.round((items.reduce((s, i) => s + i.ratingAvg, 0) / items.length) * 10) / 10
          : 4.8;

      const cacheHeader = currentUser
        ? "private, no-store"
        : "public, s-maxage=30, stale-while-revalidate=120";

      return NextResponse.json(
        {
          items,
          stats: {
            total: items.length,
            onlineCount: gpsActiveCount,
            gpsActiveCount,
            connectedCount,
            avgRating,
            responseRate: 98,
          },
        },
        { headers: { "Cache-Control": cacheHeader, Vary: "Cookie" } }
      );
    } else {
      const [favs, users] = await Promise.all([
        favPromise,
        prisma.user.findMany({
          where: {
            role: { in: ["RECRUITER", "BOTH"] },
            recruiterProfile: { isNot: null },
            isSuspended: false,
            ...bbox,
          },
          take: 300,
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
      ]);
      const favoriteSet = new Set(favs.map((f) => f.targetId));

      let items = users
        .filter((u) => u.recruiterProfile)
        .map((u) => {
          const rp = u.recruiterProfile!;
          const distanceKm = haversineDistanceKm(lat, lng, u.lat, u.lng);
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
            isFavorite: favoriteSet.has(u.id),
          };
        })
        .filter((item) => item.distanceKm <= radiusKm);

      if (category && category !== "Tous les domaines" && category !== "Tous les métiers") {
        items = items.filter((item) => item.sector === category);
      }
      if (trade && trade !== "tous les métiers" && trade !== "toutes compétences") {
        items = items.filter(
          (item) =>
            item.sector.toLowerCase().includes(trade) ||
            item.description.toLowerCase().includes(trade) ||
            item.companyName.toLowerCase().includes(trade)
        );
      }
      if (companyType && companyType !== "Tous les types") {
        items = items.filter((item) => item.companyType === companyType);
      }
      if (q) {
        items = items.filter(
          (item) =>
            item.fullName.toLowerCase().includes(q) ||
            item.companyName.toLowerCase().includes(q) ||
            item.sector.toLowerCase().includes(q) ||
            item.region.toLowerCase().includes(q) ||
            item.city.toLowerCase().includes(q) ||
            item.neighborhood.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q)
        );
      }

      if (sort === "rating") {
        items.sort((a, b) => b.ratingAvg - a.ratingAvg || a.distanceKm - b.distanceKm);
      } else {
        items.sort((a, b) => a.distanceKm - b.distanceKm);
      }

      const gpsActiveCount = items.filter((i) => i.isOnline).length;
      const connectedCount = items.filter((i) => i.isConnected).length;
      const avgRating =
        items.length > 0
          ? Math.round((items.reduce((s, i) => s + i.ratingAvg, 0) / items.length) * 10) / 10
          : 4.7;

      const cacheHeader = currentUser
        ? "private, no-store"
        : "public, s-maxage=30, stale-while-revalidate=120";

      return NextResponse.json(
        {
          items,
          stats: {
            total: items.length,
            onlineCount: gpsActiveCount,
            gpsActiveCount,
            connectedCount,
            avgRating,
            responseRate: 98,
          },
        },
        { headers: { "Cache-Control": cacheHeader, Vary: "Cookie" } }
      );
    }
  } catch (error) {
    console.error("GET /api/map/search error:", error);
    return NextResponse.json({ error: "Erreur lors de la recherche carte" }, { status: 500 });
  }
}
