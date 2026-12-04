"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  MapPin,
  Crosshair,
  Star,
  CheckCircle2,
  Send,
  Eye,
  Zap,
} from "lucide-react";
import {
  JOB_CATEGORIES,
  RADIUS_OPTIONS,
  SENEGAL_LOCATIONS,
  formatFCFA,
} from "@/lib/senegal";
import { formatDistanceKm } from "@/lib/geo";

interface MatchResult {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  city: string;
  neighborhood: string;
  isOnline: boolean;
  isVerified: boolean;
  title: string;
  category: string;
  skills: string[];
  hourlyRate: number;
  ratingAvg: number;
  ratingCount: number;
  availability: string;
  distanceKm: number;
  matchScore: number;
  reasons: string[];
}

export default function MatchingPage() {
  const [need, setNeed] = useState("Plomberie ou climatisation rapide à domicile");
  const [category, setCategory] = useState("Tous les domaines");
  const [locationId, setLocationId] = useState(SENEGAL_LOCATIONS[0]?.id || "");
  const [radiusKm, setRadiusKm] = useState(15);
  const [maxRate, setMaxRate] = useState(15000);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);

  const runMatching = useCallback(async () => {
    setLoading(true);
    const loc = SENEGAL_LOCATIONS.find((l) => l.id === locationId) || SENEGAL_LOCATIONS[0];
    const params = new URLSearchParams({
      need,
      category,
      lat: String(loc.lat),
      lng: String(loc.lng),
      radiusKm: String(radiusKm),
      maxRate: String(maxRate),
    });
    const res = await fetch(`/api/matching?${params.toString()}`, { cache: "no-store" });
    const data = await res.json();
    setMatches(data.matches || []);
    setLoading(false);
  }, [need, category, locationId, radiusKm, maxRate]);

  useEffect(() => {
    runMatching();
  }, [runMatching]);

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#062514] via-[#0e6f32] to-[#16a34a] p-6 text-white shadow-card">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-1 text-xs font-bold text-amber-200">
          <Sparkles className="h-3.5 w-3.5" />
          Algorithme de Matching Géolocalisé Ligéyalma
        </span>
        <h1 className="mt-2.5 text-2xl font-extrabold">
          Matching IA : trouvez le talent idéal dans votre rayon
        </h1>
        <p className="mt-1 text-sm text-emerald-50/90 max-w-2xl">
          Décrivez votre besoin en quelques mots, choisissez votre quartier et votre rayon en km :
          Ligéyalma classe automatiquement les prestataires les plus compatibles autour de vous.
        </p>
      </div>

      {/* Prompt & Filters Card */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Quel service ou métier recherchez-vous ?
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={need}
              onChange={(e) => setNeed(e.target.value)}
              placeholder="Ex: développeur site Wave, plombier fuite salle de bain, comptable SYSCOHADA..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium focus:bg-white focus:border-brand-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={runMatching}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-6 py-3 shadow-glow transition shrink-0"
            >
              <Sparkles className="h-4 w-4" />
              <span>Lancer le Matching IA</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Quartier / Ville</label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold"
            >
              {SENEGAL_LOCATIONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Rayon max</label>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Catégorie</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold"
            >
              {JOB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Tarif horaire max ({formatFCFA(maxRate)})
            </label>
            <input
              type="range"
              min={3000}
              max={25000}
              step={1000}
              value={maxRate}
              onChange={(e) => setMaxRate(Number(e.target.value))}
              className="w-full mt-2 accent-brand-600"
            />
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          [1, 2, 3, 4].map((n) => (
            <div key={n} className="h-48 rounded-2xl bg-white animate-pulse" />
          ))
        ) : (
          matches.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card hover:border-brand-400 transition flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <img
                        src={m.avatarUrl || ""}
                        alt={m.fullName}
                        loading="lazy"
                        decoding="async"
                        className="h-14 w-14 rounded-full object-cover"
                      />
                      {m.isOnline && (
                        <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-brand-500 ring-2 ring-white" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1">
                        {m.fullName}
                        {m.isVerified && <CheckCircle2 className="h-4 w-4 text-brand-600" />}
                      </h3>
                      <p className="text-xs font-bold text-brand-700">{m.title}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-0.5">
                          <MapPin className="h-3 w-3" /> {m.city}, {m.neighborhood}
                        </span>
                        <span className="flex items-center gap-0.5 font-bold text-brand-700">
                          <Crosshair className="h-3 w-3" /> {formatDistanceKm(m.distanceKm)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Match Score Badge */}
                  <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-emerald-700 text-white px-3 py-2 text-center shrink-0 shadow-sm">
                    <p className="text-lg font-extrabold leading-none">{m.matchScore}%</p>
                    <p className="text-[10px] font-semibold text-emerald-100 mt-0.5">Match IA</p>
                  </div>
                </div>

                {/* Why matched */}
                <div className="mt-3 space-y-1">
                  {m.reasons.map((r) => (
                    <p key={r} className="text-xs text-slate-700 flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      <span>{r}</span>
                    </p>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-extrabold text-slate-900">
                    {formatFCFA(m.hourlyRate ?? 0)}
                  </span>
                  <span className="flex items-center gap-0.5 font-bold text-slate-700">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {m.ratingAvg.toFixed(1)} ({m.ratingCount})
                  </span>
                </div>

                <div className="flex gap-2">
                  <Link
                    href={`/utilisateurs/${m.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" /> Profil
                  </Link>
                  <Link
                    href={`/messages?peerId=${m.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-brand-600 hover:bg-brand-700 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <Send className="h-3.5 w-3.5" /> Contacter
                  </Link>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
