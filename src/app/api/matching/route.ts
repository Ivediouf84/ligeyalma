import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { haversineDistanceKm } from "@/lib/geo";
import { isUserConnected } from "@/lib/presence";

function parseFiniteFloat(raw: string | null, fallback: number, min: number, max: number): number {
  const n = parseFloat(raw || "");
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export async function GET(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Inscrivez-vous ou connectez-vous pour utiliser Wuutal ligeykat." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }
    const { searchParams } = new URL(req.url);
    const need = (searchParams.get("need") || "").trim().slice(0, 160).toLowerCase();
    const category = (searchParams.get("category") || "Tous les domaines").slice(0, 120);
    const lat = parseFiniteFloat(searchParams.get("lat"), 14.6928, -90, 90);
    const lng = parseFiniteFloat(searchParams.get("lng"), -17.4467, -180, 180);
    const radiusKm = parseFiniteFloat(searchParams.get("radiusKm"), 700, 0.2, 700);
    const rawMaxRate = searchParams.get("maxRate");
    const maxRate =
      rawMaxRate !== null
        ? Math.round(parseFiniteFloat(rawMaxRate, 10_000_000, 0, 10_000_000))
        : null;

    const bbox =
      radiusKm >= 400
        ? {}
        : (() => {
            const latDelta = radiusKm / 111.0 + 0.05;
            const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
            const lngDelta = radiusKm / (111.0 * cosLat) + 0.05;
            return {
              lat: { gte: lat - latDelta, lte: lat + latDelta },
              lng: { gte: lng - lngDelta, lte: lng + lngDelta },
            };
          })();

    // Exclude current user + suspended accounts + apply bounding box
    const talents = await prisma.user.findMany({
      where: {
        id: { not: currentUser.id },
        talentProfile: { isNot: null },
        isSuspended: false,
        ...bbox,
      },
      take: 300,
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        city: true,
        neighborhood: true,
        lat: true,
        lng: true,
        isOnline: true,
        lastSeenAt: true,
        isVerified: true,
        talentProfile: {
          select: {
            title: true,
            category: true,
            skills: true,
            bio: true,
            hourlyRate: true,
            ratingAvg: true,
            ratingCount: true,
            availability: true,
          },
        },
      },
    });

    const keywords = need
      .split(/[\s,;.]+/)
      .filter((w) => w.length >= 3)
      .slice(0, 15);

    const matches = talents
      .filter((u) => u.talentProfile)
      .map((u) => {
        const tp = u.talentProfile!;
        const distanceKm = haversineDistanceKm(lat, lng, u.lat, u.lng);
        const connected = isUserConnected(u.lastSeenAt);

        let score = 45;
        const reasons: string[] = [];

        if (distanceKm <= radiusKm) {
          const proximityBonus = Math.round(((radiusKm - distanceKm) / Math.max(radiusKm, 1)) * 22);
          score += proximityBonus;
          reasons.push(`Proximité excellente (${distanceKm.toFixed(1).replace(".", ",")} km)`);
        } else {
          score -= 25;
        }

        if (category !== "Tous les domaines" && category !== "Tous les métiers" && tp.category === category) {
          score += 18;
          reasons.push(`Métier exact : ${tp.category}`);
        }

        const searchable = `${tp.title} ${tp.skills} ${tp.bio} ${tp.category} ${u.city} ${u.neighborhood}`.toLowerCase();
        const matchedKeywords = keywords.filter((kw) => searchable.includes(kw));
        if (matchedKeywords.length > 0) {
          score += Math.min(35, matchedKeywords.length * 14);
          reasons.push(`Compétences liées : ${matchedKeywords.slice(0, 3).join(", ")}`);
        } else if (keywords.length > 0) {
          score -= 18;
        }

        if (maxRate === null || tp.hourlyRate <= maxRate) {
          score += 6;
          reasons.push(
            tp.hourlyRate > 0
              ? `Tarif indicatif : ${tp.hourlyRate.toLocaleString("fr-SN")} FCFA`
              : "Tarif à négocier"
          );
        }

        if (u.isVerified) {
          score += 4;
          reasons.push("Profil vérifié Ligéyalma");
        }
        if (connected) {
          score += 4;
          reasons.push("En ligne maintenant");
        }

        score = Math.max(35, Math.min(99, score));

        return {
          id: u.id,
          fullName: u.fullName,
          avatarUrl: u.avatarUrl,
          city: u.city,
          neighborhood: u.neighborhood,
          isOnline: u.isOnline,
          isConnected: connected,
          isVerified: u.isVerified,
          title: tp.title,
          category: tp.category,
          skills: tp.skills.split(",").map((s) => s.trim()),
          hourlyRate: tp.hourlyRate,
          ratingAvg: tp.ratingAvg,
          ratingCount: tp.ratingCount,
          availability: tp.availability,
          distanceKm,
          matchScore: score,
          reasons: reasons.slice(0, 3),
        };
      })
      .filter((m) => radiusKm >= 400 || m.distanceKm <= radiusKm)
      .sort((a, b) => b.matchScore - a.matchScore || a.distanceKm - b.distanceKm)
      .slice(0, 12);

    return NextResponse.json(
      { matches },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("GET /api/matching error:", error);
    return NextResponse.json({ error: "Erreur Matching IA" }, { status: 500 });
  }
}
