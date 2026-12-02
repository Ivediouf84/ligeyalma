import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { haversineDistanceKm } from "@/lib/geo";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const need = (searchParams.get("need") || "").trim().toLowerCase();
    const category = searchParams.get("category") || "Tous les domaines";
    const lat = parseFloat(searchParams.get("lat") || "14.6928");
    const lng = parseFloat(searchParams.get("lng") || "-17.4467");
    const radiusKm = parseFloat(searchParams.get("radiusKm") || "15");
    const maxRate = parseInt(searchParams.get("maxRate") || "50000", 10);

    const talents = await prisma.user.findMany({
      where: { talentProfile: { isNot: null } },
      include: { talentProfile: true },
    });

    const keywords = need
      .split(/[\s,;.]+/)
      .filter((w) => w.length >= 3);

    const matches = talents
      .filter((u) => u.talentProfile)
      .map((u) => {
        const tp = u.talentProfile!;
        const distanceKm = haversineDistanceKm(lat, lng, u.lat, u.lng);

        // Compute transparent AI match score (0-99)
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

        const searchable = `${tp.title} ${tp.skills} ${tp.bio} ${tp.category}`.toLowerCase();
        const matchedKeywords = keywords.filter((kw) => searchable.includes(kw));
        if (matchedKeywords.length > 0) {
          score += Math.min(20, matchedKeywords.length * 10);
          reasons.push(`Compétences liées : ${matchedKeywords.slice(0, 3).join(", ")}`);
        }

        if (tp.hourlyRate <= maxRate) {
          score += 6;
          reasons.push(`Dans votre budget (${tp.hourlyRate.toLocaleString("fr-SN")} FCFA/h)`);
        }

        if (u.isVerified) {
          score += 4;
          reasons.push("Profil vérifié Ligéyalma");
        }
        if (u.isOnline) {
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
      .filter((m) => m.distanceKm <= Math.max(radiusKm, 25))
      .sort((a, b) => b.matchScore - a.matchScore || a.distanceKm - b.distanceKm)
      .slice(0, 8);

    return NextResponse.json({ matches });
  } catch (error) {
    console.error("GET /api/matching error:", error);
    return NextResponse.json({ error: "Erreur Matching IA" }, { status: 500 });
  }
}
