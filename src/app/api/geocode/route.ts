import { NextResponse } from "next/server";
import { ALL_SENEGAL_PLACES } from "@/lib/senegal-geo";

interface GeoResult {
  id: string;
  label: string;
  region: string;
  arrondissement: string;
  commune: string;
  quartier: string;
  lat: number;
  lng: number;
  source: "local" | "nominatim";
}

// Simple in-memory cache so Nominatim free API stays fast and respectful
const geoCache = new Map<string, { ts: number; data: GeoResult[] }>();

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const normalized = q
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  // 1. Instant matches from our built-in 14 regions / arrondissements / communes / quartiers DB
  const localMatches: GeoResult[] = ALL_SENEGAL_PLACES.filter((p) => {
    const hay = `${p.region} ${p.arrondissement} ${p.commune} ${p.quartier}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return hay.includes(normalized);
  })
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      label: `${p.quartier} — ${p.commune}, ${p.region}`,
      region: p.region,
      arrondissement: p.arrondissement,
      commune: p.commune,
      quartier: p.quartier,
      lat: p.lat,
      lng: p.lng,
      source: "local",
    }));

  if (localMatches.length >= 5) {
    return NextResponse.json({ results: localMatches });
  }

  // 2. Free OpenStreetMap Nominatim API restricted to Senegal (countrycodes=sn)
  const cached = geoCache.get(normalized);
  if (cached && Date.now() - cached.ts < 1000 * 60 * 30) {
    return NextResponse.json({ results: [...localMatches, ...cached.data].slice(0, 10) });
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=sn&limit=6&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "LigeyalmaSenegalSaaS/1.0 (https://ligeyalma.sn)",
        "Accept-Language": "fr",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (res.ok) {
      const raw = (await res.json()) as Array<{
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
        address?: {
          suburb?: string;
          neighbourhood?: string;
          quarter?: string;
          village?: string;
          town?: string;
          city?: string;
          county?: string;
          state?: string;
        };
      }>;

      const remoteMatches: GeoResult[] = raw.map((item) => {
        const a = item.address || {};
        const quartier = a.neighbourhood || a.quarter || a.suburb || a.village || item.display_name.split(",")[0];
        const commune = a.city || a.town || a.village || quartier;
        const arrondissement = a.county || commune;
        const region = (a.state || "Sénégal").replace(/^Région de\s+/i, "");

        return {
          id: `osm-${item.place_id}`,
          label: item.display_name.split(",").slice(0, 3).join(", "),
          region,
          arrondissement,
          commune,
          quartier,
          lat: Math.round(parseFloat(item.lat) * 10000) / 10000,
          lng: Math.round(parseFloat(item.lon) * 10000) / 10000,
          source: "nominatim",
        };
      });

      geoCache.set(normalized, { ts: Date.now(), data: remoteMatches });
      return NextResponse.json({ results: [...localMatches, ...remoteMatches].slice(0, 10) });
    }
  } catch {
    // Graceful fallback to local Senegal dataset if offline
  }

  return NextResponse.json({ results: localMatches });
}
