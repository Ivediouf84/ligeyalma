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
  LocateFixed,
  RotateCcw,
} from "lucide-react";
import {
  JOB_CATEGORIES,
  RADIUS_OPTIONS,
  SENEGAL_LOCATIONS,
  formatFCFA,
} from "@/lib/senegal";
import { formatDistanceKm } from "@/lib/geo";
import { useAuth } from "@/components/AuthContext";

interface MatchResult {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  city: string;
  neighborhood: string;
  isOnline: boolean;
  isConnected?: boolean;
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
  const { user } = useAuth();
  const [need, setNeed] = useState("");
  const [category, setCategory] = useState("Tous les domaines");
  const [locationId, setLocationId] = useState<string>("GPS");
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState(700);
  const [maxRate, setMaxRate] = useState(25000);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsCoords({
            lat: Math.round(pos.coords.latitude * 10000) / 10000,
            lng: Math.round(pos.coords.longitude * 10000) / 10000,
          });
        },
        () => {
          if (user?.lat && user?.lng) {
            setGpsCoords({ lat: user.lat, lng: user.lng });
          }
        },
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 60_000 }
      );
    } else if (user?.lat && user?.lng) {
      setGpsCoords({ lat: user.lat, lng: user.lng });
    }
  }, [user?.lat, user?.lng]);

  const runMatching = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        let lat = gpsCoords?.lat ?? user?.lat ?? SENEGAL_LOCATIONS[0].lat;
        let lng = gpsCoords?.lng ?? user?.lng ?? SENEGAL_LOCATIONS[0].lng;
        if (locationId !== "GPS") {
          const loc = SENEGAL_LOCATIONS.find((l) => l.id === locationId) || SENEGAL_LOCATIONS[0];
          lat = loc.lat;
          lng = loc.lng;
        }
        const params = new URLSearchParams({
          need: need.trim(),
          category,
          lat: String(lat),
          lng: String(lng),
          radiusKm: String(radiusKm),
          maxRate: String(maxRate),
        });
        const res = await fetch(`/api/matching?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setMatches(data.matches || []);
      } catch (e) {
        if ((e as { name?: string })?.name !== "AbortError") {
          console.error(e);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [need, category, locationId, gpsCoords, user?.lat, user?.lng, radiusKm, maxRate]
  );

  // Debounced auto-search (350ms) so typing or sliding never floods the API
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      runMatching(controller.signal);
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [runMatching]);

  const resetFilters = () => {
    setNeed("");
    setCategory("Tous les domaines");
    setLocationId("GPS");
    setRadiusKm(700);
    setMaxRate(25000);
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#062514] via-[#0e6f32] to-[#16a34a] p-5 sm:p-6 text-white shadow-card">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-1 text-xs font-bold text-amber-200">
          <Sparkles className="h-3.5 w-3.5" />
          Algorithme de Matching Géolocalisé Ligéyalma
        </span>
        <h1 className="mt-2.5 text-xl sm:text-2xl font-extrabold">
          Matching IA : trouvez le talent idéal dans votre rayon
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-emerald-50/90 max-w-2xl">
          Décrivez votre besoin en quelques mots, choisissez votre position et votre rayon :
          Ligéyalma classe automatiquement les prestataires les plus compatibles autour de vous.
        </p>
      </div>

      {/* Prompt & Filters Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runMatching();
        }}
        className="rounded-3xl bg-white p-4 sm:p-5 border border-emerald-900/10 shadow-card space-y-4"
      >
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Quel service ou métier recherchez-vous ?
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={need}
              onChange={(e) => setNeed(e.target.value)}
              placeholder="Ex: plombier, électricien, développeur web, comptable, menuisier..."
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none transition"
            />
            <button
              type="submit"
              className="btn-modern inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#128a3d] to-[#16a34a] hover:from-[#0f7432] hover:to-[#15803d] text-white font-extrabold text-sm px-6 py-3 shadow-glow shrink-0"
            >
              <Sparkles className="h-4 w-4" />
              <span>Lancer le Matching IA</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Position de recherche
            </label>
            <div className="relative flex items-center">
              <LocateFixed className="absolute left-3 h-3.5 w-3.5 text-brand-600 pointer-events-none" />
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2.5 text-xs sm:text-sm font-semibold focus:border-brand-500 focus:bg-white focus:outline-none"
              >
                <option value="GPS">Ma position actuelle (GPS)</option>
                {SENEGAL_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Rayon max</label>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-semibold focus:border-brand-500 focus:bg-white focus:outline-none"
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-semibold focus:border-brand-500 focus:bg-white focus:outline-none"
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
              Tarif max ({formatFCFA(maxRate)})
            </label>
            <input
              type="range"
              min={3000}
              max={50000}
              step={1000}
              value={maxRate}
              onChange={(e) => setMaxRate(Number(e.target.value))}
              className="w-full mt-2.5 accent-brand-600 cursor-pointer"
            />
          </div>
        </div>
      </form>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-48 rounded-3xl bg-white/80 animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center border border-emerald-900/10 shadow-card space-y-3">
          <Sparkles className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="text-sm font-extrabold text-slate-800">
            Aucun talent trouvé avec ces critères
          </p>
          <p className="text-xs text-slate-500">
            Essayez d&apos;élargir le rayon ou de réinitialiser les filtres pour découvrir tous les
            talents disponibles au Sénégal.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="btn-modern inline-flex items-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-4 py-2.5 shadow-sm"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Réinitialiser les filtres</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m) => (
            <div
              key={m.id}
              className="rounded-3xl bg-white p-5 border border-emerald-900/10 shadow-card hover:shadow-lg hover:border-brand-300 transition-all flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={m.avatarUrl || ""}
                        alt={m.fullName}
                        loading="lazy"
                        decoding="async"
                        className="h-14 w-14 rounded-full object-cover ring-2 ring-emerald-100"
                      />
                      <span
                        title={m.isConnected ? "En ligne maintenant" : "Hors ligne"}
                        className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full ring-2 ring-white ${
                          m.isConnected ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1 truncate">
                        <span className="truncate">{m.fullName}</span>
                        {m.isVerified && (
                          <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                        )}
                      </h3>
                      <p className="text-xs font-bold text-brand-700 truncate">{m.title}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5 flex-wrap">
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
                    className="btn-modern inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" /> Profil
                  </Link>
                  <Link
                    href={`/messages?peerId=${m.id}`}
                    className="btn-modern inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#128a3d] to-[#16a34a] hover:from-[#0f7432] hover:to-[#15803d] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs"
                  >
                    <Send className="h-3.5 w-3.5" /> Contacter
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
