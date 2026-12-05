"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MapPin,
  Crosshair,
  Briefcase,
  Building2,
  Star,
  Search,
  Map as MapIcon,
  List,
  Heart,
  MessageSquare,
  CheckCircle2,
  ShieldCheck,
  Users,
  ArrowRight,
  Clock,
  SlidersHorizontal,
} from "lucide-react";
import { SENEGAL_HIERARCHY } from "@/lib/senegal-geo";
import { TRADE_DOMAINS, TOTAL_TRADES_COUNT } from "@/lib/trades";
import { RADIUS_OPTIONS, formatFCFA } from "@/lib/senegal";
import { formatDistanceKm, formatRadiusLabel } from "@/lib/geo";
import type { MapItem } from "./SenegalMap";
import { useAuth } from "./AuthContext";

const SenegalMap = dynamic(() => import("./SenegalMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[540px] lg:h-[600px] rounded-2xl bg-slate-200/70 animate-pulse flex items-center justify-center text-sm font-semibold text-slate-500">
      Chargement de la carte interactive du Sénégal...
    </div>
  ),
});

interface MapExplorerProps {
  mode: "talents" | "recruiters";
}

export function MapExplorer({ mode }: MapExplorerProps) {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const { user, refreshUser } = useAuth();

  // Default to ALL 14 regions of Senegal so EVERY registered user (Dakar, Fatick, Thiès, Touba...) is visible immediately!
  const [selectedRegion, setSelectedRegion] = useState("14 régions");
  const [selectedTrade, setSelectedTrade] = useState("Tous les métiers");
  const [radiusIndex, setRadiusIndex] = useState(RADIUS_OPTIONS.length - 1); // Tout le Sénégal (700 km)

  const [centerLat, setCenterLat] = useState(14.4974);
  const [centerLng, setCenterLng] = useState(-14.4524);
  const [sort, setSort] = useState("distance");
  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const [items, setItems] = useState<MapItem[]>([]);
  const [stats, setStats] = useState({ total: 0, onlineCount: 0, avgRating: 4.8, responseRate: 98 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);

  const radiusKm = RADIUS_OPTIONS[radiusIndex]?.value ?? 10;

  const handleRegionChange = (regionName: string) => {
    setSelectedRegion(regionName);
    if (regionName === "14 régions") {
      setCenterLat(14.4974);
      setCenterLng(-14.4524);
      setRadiusIndex(RADIUS_OPTIONS.length - 1);
      return;
    }
    const r = SENEGAL_HIERARCHY.find((x) => x.name === regionName);
    if (r) {
      setCenterLat(r.lat);
      setCenterLng(r.lng);
      if (radiusKm >= 500) {
        setRadiusIndex(7); // 20 km when zooming into a specific region
      }
    }
  };

  const handleRadiusSelect = (val: number) => {
    const idx = RADIUS_OPTIONS.findIndex((r) => r.value === val);
    if (idx !== -1) {
      setRadiusIndex(idx);
      if (val >= 700) {
        setSelectedRegion("14 régions");
      }
    }
  };

  const fetchResults = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        mode,
        lat: String(centerLat),
        lng: String(centerLng),
        radiusKm: String(radiusKm),
        sort,
      });
      if (initialQ.trim()) params.set("q", initialQ.trim());

      if (selectedTrade !== "Tous les métiers") {
        // Check if selected value is a domain prefix ("DOMAIN::...") or a specific trade
        if (selectedTrade.startsWith("DOMAIN::")) {
          params.set("category", selectedTrade.replace("DOMAIN::", ""));
        } else {
          params.set("trade", selectedTrade);
        }
      }

      // Allow browser/CDN caching for anonymous map visitors; keep fresh for signed-in users
      const res = await fetch(
        `/api/map/search?${params.toString()}`,
        user ? { cache: "no-store", signal } : { signal }
      );
      const data = await res.json();
      const list: MapItem[] = data.items || [];
      setItems(list);
      setStats(data.stats || { total: list.length, onlineCount: list.length, avgRating: 4.8, responseRate: 98 });
      setSelectedId((prev) => (prev && list.some((i) => i.id === prev) ? prev : list[0]?.id || null));
    } catch (e) {
      if ((e as { name?: string })?.name !== "AbortError") {
        console.error(e);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [mode, centerLat, centerLng, radiusKm, selectedTrade, initialQ, sort, user]);

  useEffect(() => {
    const controller = new AbortController();
    // 250ms debounce avoids firing a burst of API requests while sliding the radius bar
    const timer = window.setTimeout(() => {
      fetchResults(controller.signal);
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fetchResults]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert("La géolocalisation n'est pas prise en charge par votre navigateur.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenterLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setCenterLng(Math.round(pos.coords.longitude * 10000) / 10000);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setCenterLat(14.6752);
        setCenterLng(-17.4412);
      },
      { timeout: 6000 }
    );
  };

  const handleToggleFavorite = async (targetId: string) => {
    if (!user) {
      alert("Connectez-vous pour enregistrer vos favoris.");
      return;
    }
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetId }),
    });
    if (res.status === 402) {
      const data = await res.json();
      alert(data.error || "Limite de 10 favoris atteinte sur le Plan Gratuit. Passez au Pass payant sur /abonnement.");
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setItems((prev) =>
        prev.map((item) => (item.id === targetId ? { ...item, isFavorite: data.isFavorite } : item))
      );
      refreshUser();
    }
  };

  const isTalents = mode === "talents";

  return (
    <div className="space-y-4">
      {/* Green Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0e7a34] via-[#159441] to-[#1db954] px-5 py-4 text-white shadow-card">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur border border-white/25">
              {isTalents ? (
                <MapPin className="h-6 w-6 text-white" />
              ) : (
                <Building2 className="h-6 w-6 text-white" />
              )}
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {isTalents
                  ? "Carte des travailleurs & talents actifs"
                  : "Carte des recruteurs & clients à proximité"}
              </h1>
              <p className="text-xs sm:text-sm text-emerald-50/95">
                Choisissez votre région, votre métier ({TOTAL_TRADES_COUNT} métiers) et votre rayon (de 200 m jusqu&apos;aux 14 régions)
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white text-slate-900 px-4 py-2 shadow-sm flex items-center gap-3 self-start sm:self-center">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-brand-700">
                <span className="h-2 w-2 rounded-full bg-brand-500 animate-pulse" />
                En ligne maintenant
              </p>
              <p className="text-xl font-extrabold leading-tight">
                {stats.onlineCount}{" "}
                <span className="text-xs font-semibold text-slate-500">dans ce rayon</span>
              </p>
            </div>
            <Users className="h-6 w-6 text-brand-600" />
          </div>
        </div>
      </div>

      {/* Simple 3-Field Search Form: Région + Métier + Rayon (200 m -> 14 régions) */}
      <div className="rounded-2xl bg-white p-4 shadow-card border border-slate-200/80 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* 1. Région */}
          <div className="md:col-span-3">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Région
            </label>
            <div className="relative flex items-center">
              <MapPin className="absolute left-3 h-4 w-4 text-brand-600 pointer-events-none" />
              <select
                value={selectedRegion}
                onChange={(e) => handleRegionChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-3 py-2.5 text-sm font-bold text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none"
              >
                <option value="14 régions">Toutes les 14 régions</option>
                {SENEGAL_HIERARCHY.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2. Métier (grouped by all 14 domains) */}
          <div className="md:col-span-4">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Métier
            </label>
            <div className="relative flex items-center">
              <Briefcase className="absolute left-3 h-4 w-4 text-brand-600 pointer-events-none" />
              <select
                value={selectedTrade}
                onChange={(e) => setSelectedTrade(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-3 py-2.5 text-sm font-bold text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none"
              >
                <option value="Tous les métiers">Tous les métiers ({TOTAL_TRADES_COUNT})</option>
                {TRADE_DOMAINS.map((dom) => (
                  <optgroup key={dom.id} label={`── ${dom.name} ──`}>
                    <option value={`DOMAIN::${dom.name}`}>
                      Tous — {dom.name}
                    </option>
                    {dom.trades.map((t) => (
                      <option key={`${dom.id}-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {/* 3. Rayon (200 m -> 14 régions) */}
          <div className="md:col-span-3">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Rayon
            </label>
            <div className="relative flex items-center">
              <Crosshair className="absolute left-3 h-4 w-4 text-brand-600 pointer-events-none" />
              <select
                value={radiusKm}
                onChange={(e) => handleRadiusSelect(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-3 py-2.5 text-sm font-bold text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none"
              >
                {RADIUS_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search Button */}
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => fetchResults()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-4 py-2.5 shadow-sm transition"
            >
              <Search className="h-4 w-4" />
              <span>Rechercher</span>
            </button>
          </div>
        </div>

        {/* Stepped Radius Slider (200 m -> 14 régions) + Map/List Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
          <div className="flex items-center gap-3 flex-1 min-w-[260px]">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600 shrink-0">
              <SlidersHorizontal className="h-3.5 w-3.5 text-brand-600" />
              Rayon :
            </span>
            <span className="text-[11px] font-semibold text-slate-400 shrink-0">200 m</span>
            <input
              type="range"
              min={0}
              max={RADIUS_OPTIONS.length - 1}
              step={1}
              value={radiusIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setRadiusIndex(idx);
                if (RADIUS_OPTIONS[idx]?.value >= 700) {
                  setSelectedRegion("14 régions");
                }
              }}
              className="w-full max-w-xs accent-brand-600 cursor-pointer"
            />
            <span className="text-[11px] font-semibold text-slate-400 shrink-0">14 régions</span>
            <span className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-xs font-extrabold text-brand-700 shrink-0">
              {formatRadiusLabel(radiusKm)}
            </span>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === "map"
                  ? "bg-brand-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Carte
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === "list"
                  ? "bg-brand-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Liste
            </button>
          </div>
        </div>
      </div>

      {/* Main Split View: Map (Left) + Live Results Panel (Right) */}
      {viewMode === "map" ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-8">
            <SenegalMap
              mode={mode}
              centerLat={centerLat}
              centerLng={centerLng}
              radiusKm={radiusKm}
              items={items}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onCenterChange={(lat, lng) => {
                setCenterLat(lat);
                setCenterLng(lng);
              }}
              onLocateMe={handleLocateMe}
              onToggleFavorite={handleToggleFavorite}
              locating={locating}
            />
          </div>

          {/* Right Panel: Live Results List */}
          <div className="xl:col-span-4 rounded-2xl bg-white border border-slate-200/80 shadow-card flex flex-col h-[540px] lg:h-[600px]">
            <div className="p-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-brand-600" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isTalents ? `Résultats (${items.length})` : `Recruteurs en ligne`}
                </h2>
              </div>

              {isTalents ? (
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  <option value="distance">Plus proches</option>
                  <option value="rating">Mieux notés</option>
                  <option value="rate_asc">Tarif croissant</option>
                </select>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-brand-700">
                  <span className="h-2 w-2 rounded-full bg-brand-500 animate-pulse" />
                  {stats.onlineCount} en ligne
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
              {loading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                  <MapPin className="h-10 w-10 text-slate-300 mb-2" />
                  <p className="text-sm font-bold text-slate-700">
                    Aucun résultat dans un rayon de {formatRadiusLabel(radiusKm)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Augmentez le rayon ou passez à « 14 régions ».
                  </p>
                  <button
                    type="button"
                    onClick={() => handleRegionChange("14 régions")}
                    className="mt-3 rounded-xl bg-brand-600 text-white text-xs font-bold px-4 py-2 hover:bg-brand-700"
                  >
                    Élargir aux 14 régions
                  </button>
                </div>
              ) : (
                items.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`group rounded-xl p-3 border transition cursor-pointer ${
                        isSelected
                          ? "bg-brand-50/70 border-brand-500 ring-1 ring-brand-500/30"
                          : "bg-white border-slate-200/80 hover:border-brand-300 hover:bg-slate-50/70"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="relative shrink-0">
                          <img
                            src={item.avatarUrl || ""}
                            alt={item.fullName}
                            className="h-12 w-12 rounded-full object-cover"
                          />
                          {item.isOnline && (
                            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-brand-500 ring-2 ring-white" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="text-sm font-extrabold text-slate-900 truncate flex items-center gap-1">
                              <span>{item.fullName}</span>
                              {item.isVerified && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                              )}
                            </h3>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 shrink-0">
                              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                              En ligne
                            </span>
                          </div>

                          <p className="text-xs font-semibold text-slate-700 truncate mt-0.5">
                            {isTalents ? item.title : item.companyName}
                          </p>

                          <div className="mt-1 flex items-center flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-slate-400" />
                              {item.city}, {item.neighborhood}
                            </span>
                            <span className="font-bold text-brand-700">
                              {formatDistanceKm(item.distanceKm)}
                            </span>
                            <span className="flex items-center gap-0.5 font-bold text-slate-800">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {item.ratingAvg.toFixed(1)}
                            </span>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            {isTalents ? (
                              <span className="text-[11px] font-extrabold text-slate-800">
                                {formatFCFA(item.hourlyRate ?? 0)}
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-brand-700">
                                {item.activeNeeds} besoin{(item.activeNeeds || 0) > 1 ? "s" : ""} actif
                                {(item.activeNeeds || 0) > 1 ? "s" : ""}
                              </span>
                            )}

                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/utilisateurs/${item.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition"
                              >
                                Voir profil
                              </Link>
                              <Link
                                href={`/messages?peerId=${item.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 rounded-lg bg-brand-600 hover:bg-brand-700 px-2.5 py-1 text-[11px] font-bold text-white transition"
                              >
                                <MessageSquare className="h-3 w-3" />
                                Contacter
                              </Link>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleFavorite(item.id);
                                }}
                                className={`p-1 rounded-lg border transition ${
                                  item.isFavorite
                                    ? "border-rose-200 bg-rose-50 text-rose-500"
                                    : "border-slate-200 text-slate-400 hover:text-rose-500"
                                }`}
                                title="Favori"
                              >
                                <Heart
                                  className={`h-3.5 w-3.5 ${item.isFavorite ? "fill-rose-500" : ""}`}
                                />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card hover:border-brand-400 transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={item.avatarUrl || ""}
                      alt={item.fullName}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1">
                        {item.fullName}
                        {item.isVerified && <CheckCircle2 className="h-4 w-4 text-brand-600" />}
                      </h3>
                      <p className="text-xs font-semibold text-brand-700">
                        {isTalents ? item.title : item.companyName}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                    {formatDistanceKm(item.distanceKm)}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {item.city}, {item.neighborhood}
                  </span>
                  <span className="flex items-center gap-1 font-bold text-slate-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {item.ratingAvg.toFixed(1)} ({item.ratingCount})
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900">
                  {isTalents
                    ? formatFCFA(item.hourlyRate ?? 0)
                    : `${item.activeNeeds} offres`}
                </span>
                <div className="flex gap-2">
                  <Link
                    href={`/utilisateurs/${item.id}`}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Profil
                  </Link>
                  <Link
                    href={`/messages?peerId=${item.id}`}
                    className="rounded-xl bg-brand-600 hover:bg-brand-700 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Contacter
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bottom KPI Strip */}
      <div className="rounded-2xl bg-white p-4 shadow-card border border-slate-200/80 flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="grid grid-cols-3 gap-4 sm:gap-8 w-full lg:w-auto">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base sm:text-lg font-extrabold text-slate-900">{stats.total}</p>
              <p className="text-[11px] text-slate-500">
                {isTalents ? "Talents dans ce rayon" : "Recruteurs actifs"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-brand-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base sm:text-lg font-extrabold text-slate-900">
                {stats.responseRate}%
              </p>
              <p className="text-[11px] text-slate-500">Taux de réponse</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
              <Star className="h-5 w-5 fill-amber-400" />
            </div>
            <div>
              <p className="text-base sm:text-lg font-extrabold text-slate-900">
                {stats.avgRating}/5
              </p>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <Clock className="h-3 w-3" /> En temps réel
              </p>
            </div>
          </div>
        </div>

        {user?.isAdmin ? (
          <Link
            href="/admin"
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm px-6 py-3 shadow-sm transition"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Ouvrir l&apos;Administration</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : (
          <Link
            href="/abonnement"
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-6 py-3 shadow-glow transition"
          >
            <Briefcase className="h-4 w-4" />
            <span>Activer mon Pass (1 000 F / 5 000 F)</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
