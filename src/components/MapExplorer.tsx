"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MapPin,
  Crosshair,
  LocateFixed,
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
  X,
  Info,
  ChevronDown,
} from "lucide-react";
import { ALL_TRADES, TOTAL_TRADES_COUNT, normalizeSearchText } from "@/lib/trades";
import { RADIUS_OPTIONS, formatFCFA } from "@/lib/senegal";
import { formatDistanceKm, formatRadiusLabel } from "@/lib/geo";
import type { MapItem } from "./SenegalMap";
import { useAuth } from "./AuthContext";

interface RecruiterDirEntry {
  id: string;
  fullName: string;
  companyName: string;
  label: string;
  city: string;
  sector: string;
  isOnline: boolean;
}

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

  // Starts automatically from the user's current GPS position (200 m -> 700 km covering all Senegal)
  const [gpsStatus, setGpsStatus] = useState<"locating" | "active" | "fallback">("locating");
  const [searchText, setSearchText] = useState(initialQ);
  const [selectedTrade, setSelectedTrade] = useState("Tous les métiers");
  const [selectedRecruiterId, setSelectedRecruiterId] = useState("");
  const [recruiterDirectory, setRecruiterDirectory] = useState<RecruiterDirEntry[]>([]);
  const [radiusIndex, setRadiusIndex] = useState(RADIUS_OPTIONS.length - 1); // 700 km (Tout le Sénégal)

  const [centerLat, setCenterLat] = useState(14.6928);
  const [centerLng, setCenterLng] = useState(-17.4467);
  const [sort, setSort] = useState("distance");
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [autoListNotice, setAutoListNotice] = useState(false);

  const [items, setItems] = useState<MapItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    onlineCount: 0,
    gpsActiveCount: 0,
    gpsActiveOnMapCount: 0,
    offGpsCount: 0,
    connectedCount: 0,
    avgRating: 4.8,
    responseRate: 98,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const lastAutoSwitchSigRef = useRef<string>("");

  useEffect(() => {
    setSearchText(initialQ);
  }, [initialQ]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);

  const radiusKm = RADIUS_OPTIONS[radiusIndex]?.value ?? 700;

  const handleRadiusSelect = (val: number) => {
    const idx = RADIUS_OPTIONS.findIndex((r) => r.value === val);
    if (idx !== -1) {
      setRadiusIndex(idx);
    }
  };

  // Auto-detect user's current GPS location on page open (fallback to user profile coords if denied)
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!navigator.geolocation) {
      if (user?.lat && user?.lng) {
        setCenterLat(user.lat);
        setCenterLng(user.lng);
      }
      setGpsStatus("fallback");
      return;
    }

    setLocating(true);
    setGpsStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenterLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setCenterLng(Math.round(pos.coords.longitude * 10000) / 10000);
        setGpsStatus("active");
        setLocating(false);
      },
      () => {
        if (user?.lat && user?.lng) {
          setCenterLat(user.lat);
          setCenterLng(user.lng);
        }
        setGpsStatus("fallback");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60_000 }
    );
  }, [user?.lat, user?.lng]);

  const isAuthenticated = Boolean(user);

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
      const cleanQ = searchText.trim();
      if (cleanQ) params.set("q", cleanQ);

      if (mode === "talents" && selectedTrade !== "Tous les métiers") {
        if (selectedTrade.startsWith("DOMAIN::")) {
          params.set("category", selectedTrade.replace("DOMAIN::", ""));
        } else {
          params.set("trade", selectedTrade);
        }
      }

      if (mode === "recruiters" && selectedRecruiterId) {
        params.set("recruiterId", selectedRecruiterId);
      }

      // Allow browser/CDN caching for anonymous map visitors; keep fresh for signed-in users
      const res = await fetch(
        `/api/map/search?${params.toString()}`,
        isAuthenticated ? { cache: "no-store", signal } : { signal }
      );
      const data = await res.json();
      const list: MapItem[] = data.items || [];
      setItems(list);
      if (Array.isArray(data.recruiterDirectory)) {
        setRecruiterDirectory(data.recruiterDirectory);
      }

      const gpsOnMap =
        typeof data.stats?.gpsActiveOnMapCount === "number"
          ? data.stats.gpsActiveOnMapCount
          : list.filter((i) => i.isOnline && i.inRadius !== false).length;
      const offGps =
        typeof data.stats?.offGpsCount === "number"
          ? data.stats.offGpsCount
          : list.filter((i) => !i.isOnline || i.inRadius === false).length;

      setStats(
        data.stats || {
          total: list.length,
          onlineCount: list.filter((i) => i.isOnline).length,
          gpsActiveCount: list.filter((i) => i.isOnline).length,
          gpsActiveOnMapCount: gpsOnMap,
          offGpsCount: offGps,
          connectedCount: list.filter((i) => i.isConnected).length,
          avgRating: 4.8,
          responseRate: 98,
        }
      );

      // Si le métier ou recruteur recherché n'a pas activé son GPS (0 point sur la carte),
      // basculer automatiquement sur la liste pour afficher les personnes trouvées à contacter !
      const hasSearch = Boolean(
        cleanQ ||
          (mode === "talents" && selectedTrade !== "Tous les métiers") ||
          (mode === "recruiters" && selectedRecruiterId)
      );
      const searchSig = `${mode}|${cleanQ}|${selectedTrade}|${selectedRecruiterId}`;
      if (hasSearch && list.length > 0 && gpsOnMap === 0) {
        setAutoListNotice(true);
        if (lastAutoSwitchSigRef.current !== searchSig) {
          lastAutoSwitchSigRef.current = searchSig;
          setViewMode("list");
        }
      } else {
        setAutoListNotice(false);
        if (!hasSearch) {
          lastAutoSwitchSigRef.current = "";
        }
      }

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
  }, [
    mode,
    centerLat,
    centerLng,
    radiusKm,
    searchText,
    selectedTrade,
    selectedRecruiterId,
    sort,
    isAuthenticated,
  ]);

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
    setGpsStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenterLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setCenterLng(Math.round(pos.coords.longitude * 10000) / 10000);
        setGpsStatus("active");
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGpsStatus("fallback");
        if (user?.lat && user?.lng) {
          setCenterLat(user.lat);
          setCenterLng(user.lng);
        }
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleToggleFavorite = async (targetId: string) => {
    if (!user) {
      alert("Connectez-vous pour enregistrer vos favoris.");
      return;
    }
    const currentItem = items.find((i) => i.id === targetId);
    const prevFav = Boolean(currentItem?.isFavorite);
    // Optimistic flip for instant tactile feedback
    setItems((prev) =>
      prev.map((item) => (item.id === targetId ? { ...item, isFavorite: !prevFav } : item))
    );
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId }),
      });
      if (res.status === 402) {
        setItems((prev) =>
          prev.map((item) => (item.id === targetId ? { ...item, isFavorite: prevFav } : item))
        );
        const data = await res.json();
        alert(
          data.error ||
            "Limite de 10 favoris atteinte sur le Plan Gratuit. Passez au Pass payant sur /abonnement."
        );
        return;
      }
      if (!res.ok) {
        setItems((prev) =>
          prev.map((item) => (item.id === targetId ? { ...item, isFavorite: prevFav } : item))
        );
        return;
      }
      const data = await res.json();
      setItems((prev) =>
        prev.map((item) => (item.id === targetId ? { ...item, isFavorite: data.isFavorite } : item))
      );
      refreshUser();
    } catch {
      setItems((prev) =>
        prev.map((item) => (item.id === targetId ? { ...item, isFavorite: prevFav } : item))
      );
    }
  };

  const isTalents = mode === "talents";

  return (
    <div className="space-y-1.5 sm:space-y-2.5">
      {/* Ultra-compact Green Hero Banner so the map is immediately visible on mobile */}
      <div className="relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#085c27] via-[#128f3f] to-[#18b854] px-3 py-1.5 sm:px-4 sm:py-2.5 text-white shadow-[0_10px_24px_-10px_rgba(10,115,48,0.55)] border border-emerald-300/25">
        <div aria-hidden="true" className="hero-pattern pointer-events-none absolute inset-0 opacity-50" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg sm:rounded-xl bg-white/15 backdrop-blur border border-white/25">
              {isTalents ? (
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              ) : (
                <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-lg font-extrabold tracking-tight truncate">
                {isTalents
                  ? "Carte des talents"
                  : "Carte des recruteurs"}
              </h1>
              <p className="hidden sm:block text-[11px] text-emerald-50/95">
                {TOTAL_TRADES_COUNT} métiers • Rayon de 200 m à 700 km (14 régions)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              className="rounded-lg sm:rounded-xl bg-white text-slate-900 px-2 py-1 sm:px-2.5 sm:py-1.5 shadow-sm flex items-center gap-1"
              title="Nombre exact de personnes ayant activé leur GPS sur la carte"
            >
              <MapPin className="h-3 w-3 text-brand-600 shrink-0" />
              <p className="text-[11px] sm:text-xs font-extrabold text-slate-900 whitespace-nowrap leading-none">
                {stats.gpsActiveCount ?? stats.onlineCount}{" "}
                <span className="text-[10px] font-bold text-brand-700">GPS</span>
              </p>
            </div>

            <div
              className="rounded-lg sm:rounded-xl bg-white text-slate-900 px-2 py-1 sm:px-2.5 sm:py-1.5 shadow-sm flex items-center gap-1"
              title="Nombre exact de personnes actuellement connectées"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <p className="text-[11px] sm:text-xs font-extrabold text-slate-900 whitespace-nowrap leading-none">
                {stats.connectedCount ?? 0}{" "}
                <span className="text-[10px] font-bold text-emerald-700">en ligne</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filtre GPS rapproché : 1. Position GPS + 2. Rayon -> 3. Écrire + Choisir (A → Z) -> 4. Actions */}
      <div className="rounded-xl sm:rounded-2xl bg-white p-2 sm:p-3 shadow-card border border-slate-200/80 space-y-1.5 sm:space-y-2">
        <div className="grid grid-cols-2 gap-1.5 items-center">
          {/* 1. Ma position actuelle (GPS activé) */}
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className={`w-full flex items-center justify-between gap-1 rounded-lg sm:rounded-xl border px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-extrabold transition min-w-0 ${
              gpsStatus === "active"
                ? "border-brand-400 bg-emerald-50 text-brand-900 hover:bg-emerald-100"
                : "border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100"
            }`}
            title="Ma position actuelle (GPS)"
          >
            <span className="flex items-center gap-1 min-w-0 truncate">
              <LocateFixed
                className={`h-3.5 w-3.5 shrink-0 ${
                  locating
                    ? "animate-spin text-brand-600"
                    : gpsStatus === "active"
                    ? "text-brand-600"
                    : "text-amber-600"
                }`}
              />
              <span className="truncate">
                {locating
                  ? "GPS..."
                  : gpsStatus === "active"
                  ? "Ma position (GPS)"
                  : "Activer mon GPS"}
              </span>
            </span>
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                gpsStatus === "active" ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
              }`}
            />
          </button>

          {/* 2. Choix du rayon (200 m à 700 km — Tout le Sénégal) */}
          <div className="relative flex items-center min-w-0">
            <Crosshair className="absolute left-2 h-3.5 w-3.5 text-brand-600 pointer-events-none" />
            <select
              aria-label="Rayon de 200 m à 700 km"
              value={radiusKm}
              onChange={(e) => handleRadiusSelect(Number(e.target.value))}
              className="w-full rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50/80 pl-7 pr-1.5 py-1.5 text-[11px] sm:text-xs font-bold text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none truncate"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. Écrire librement + Choisir dans la liste alphabétique (taille réduite) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 items-center">
          {/* Champ texte libre */}
          <div className="relative flex items-center min-w-0">
            <Search className="absolute left-2.5 h-3.5 w-3.5 text-brand-600 pointer-events-none" />
            <input
              type="text"
              aria-label={
                isTalents
                  ? "Écrire le nom du métier ou du talent recherché"
                  : "Écrire le nom du recruteur ou de l'entreprise"
              }
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={
                isTalents
                  ? "Écrire un métier (taximan, thiak thiak, vendeuse...)"
                  : "Écrire nom du recruteur, entreprise ou secteur..."
              }
              className="w-full rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50/80 pl-8 pr-7 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText("")}
                aria-label="Effacer la recherche"
                className="absolute right-2 p-0.5 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Liste déroulante personnalisée (A -> Z), petite taille de texte + petit rond où l'on coche */}
          <div ref={pickerRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => {
                setPickerOpen((o) => !o);
                setPickerQuery("");
              }}
              aria-expanded={pickerOpen}
              aria-label={
                isTalents
                  ? "Choisir un métier par ordre alphabétique"
                  : "Choisir un recruteur par ordre alphabétique"
              }
              className="w-full flex items-center justify-between gap-1.5 rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white pl-2.5 pr-2 py-1.5 text-[10px] sm:text-[11px] font-bold text-slate-800 focus:border-brand-500 focus:outline-none transition min-w-0"
            >
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                {isTalents ? (
                  <Briefcase className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                ) : (
                  <Building2 className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                )}
                <span className="truncate">
                  {isTalents
                    ? selectedTrade === "Tous les métiers"
                      ? `Choisir un métier (A → Z • ${TOTAL_TRADES_COUNT})`
                      : selectedTrade
                    : selectedRecruiterId
                    ? recruiterDirectory.find((r) => r.id === selectedRecruiterId)?.label ||
                      "Recruteur sélectionné"
                    : `Choisir un recruteur (A → Z • ${recruiterDirectory.length})`}
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-500 shrink-0 transition-transform ${
                  pickerOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {pickerOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 z-[460] rounded-xl bg-white border border-emerald-200 shadow-2xl overflow-hidden flex flex-col max-h-64">
                <div className="p-1.5 border-b border-slate-100 bg-emerald-50/40 flex items-center gap-1.5">
                  <Search className="h-3 w-3 text-slate-400 shrink-0 ml-1" />
                  <input
                    type="text"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder={isTalents ? "Filtrer un métier..." : "Filtrer un recruteur..."}
                    className="w-full bg-transparent text-[11px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                    autoFocus
                  />
                  {pickerQuery && (
                    <button
                      type="button"
                      onClick={() => setPickerQuery("")}
                      className="text-slate-400 hover:text-slate-600 p-0.5"
                      aria-label="Effacer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="overflow-y-auto divide-y divide-slate-100/70">
                  {isTalents ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTrade("Tous les métiers");
                          setPickerOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-emerald-50/70 transition"
                      >
                        <span className="text-[11px] font-bold text-brand-700 truncate">
                          Tous les métiers ({TOTAL_TRADES_COUNT})
                        </span>
                        <span
                          className={`h-3 w-3 rounded-full border flex items-center justify-center shrink-0 ${
                            selectedTrade === "Tous les métiers"
                              ? "border-brand-600 bg-brand-600"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {selectedTrade === "Tous les métiers" && (
                            <span className="h-1 w-1 rounded-full bg-white" />
                          )}
                        </span>
                      </button>

                      {ALL_TRADES.filter(
                        (t) =>
                          !pickerQuery.trim() ||
                          normalizeSearchText(t).includes(normalizeSearchText(pickerQuery))
                      ).map((t) => {
                        const checked = selectedTrade === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setSelectedTrade(t);
                              setPickerOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left transition ${
                              checked ? "bg-emerald-50" : "hover:bg-slate-50"
                            }`}
                          >
                            <span className="text-[11px] font-medium text-slate-800 leading-tight truncate">
                              {t}
                            </span>
                            <span
                              className={`h-3 w-3 rounded-full border flex items-center justify-center shrink-0 ${
                                checked
                                  ? "border-brand-600 bg-brand-600"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {checked && <span className="h-1 w-1 rounded-full bg-white" />}
                            </span>
                          </button>
                        );
                      })}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRecruiterId("");
                          setPickerOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-emerald-50/70 transition"
                      >
                        <span className="text-[11px] font-bold text-brand-700 truncate">
                          Tous les recruteurs ({recruiterDirectory.length})
                        </span>
                        <span
                          className={`h-3 w-3 rounded-full border flex items-center justify-center shrink-0 ${
                            !selectedRecruiterId
                              ? "border-brand-600 bg-brand-600"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {!selectedRecruiterId && (
                            <span className="h-1 w-1 rounded-full bg-white" />
                          )}
                        </span>
                      </button>

                      {recruiterDirectory
                        .filter(
                          (r) =>
                            !pickerQuery.trim() ||
                            normalizeSearchText(r.label).includes(normalizeSearchText(pickerQuery))
                        )
                        .map((r) => {
                          const checked = selectedRecruiterId === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setSelectedRecruiterId(r.id);
                                setPickerOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left transition ${
                                checked ? "bg-emerald-50" : "hover:bg-slate-50"
                              }`}
                            >
                              <span className="text-[11px] font-medium text-slate-800 leading-tight truncate">
                                {r.label}
                              </span>
                              <span
                                className={`h-3 w-3 rounded-full border flex items-center justify-center shrink-0 ${
                                  checked
                                    ? "border-brand-600 bg-brand-600"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {checked && <span className="h-1 w-1 rounded-full bg-white" />}
                              </span>
                            </button>
                          );
                        })}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4. Bouton principal compact + bascule Carte / Liste / Offres rapprochés */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => fetchResults()}
            className="btn-modern btn-primary btn-sheen flex-1 min-w-[145px] inline-flex items-center justify-center gap-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs py-2 px-3"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Rechercher autour de moi</span>
          </button>

          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200/80 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                viewMode === "map"
                  ? "bg-gradient-to-r from-[#128a3d] to-[#16a34a] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MapIcon className="h-3 w-3" />
              Carte
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                viewMode === "list"
                  ? "bg-gradient-to-r from-[#128a3d] to-[#16a34a] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="h-3 w-3" />
              Liste
            </button>
          </div>

          <Link
            href="/offres?tab=OFFRE"
            className="btn-modern btn-tab-offre inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap shrink-0"
          >
            <Briefcase className="h-3 w-3 shrink-0" />
            <span>Offres</span>
          </Link>
        </div>

        {/* Curseur fin du rayon */}
        <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
          <SlidersHorizontal className="h-3 w-3 text-brand-600 shrink-0" />
          <input
            type="range"
            aria-label="Rayon de recherche"
            min={0}
            max={RADIUS_OPTIONS.length - 1}
            step={1}
            value={radiusIndex}
            onChange={(e) => {
              setRadiusIndex(Number(e.target.value));
            }}
            className="flex-1 h-1.5 accent-brand-600 cursor-pointer"
          />
          <span className="rounded-full bg-brand-50 border border-brand-200 px-2 py-0.5 text-[10px] font-extrabold text-brand-700 shrink-0 whitespace-nowrap">
            {formatRadiusLabel(radiusKm)}
          </span>
        </div>
      </div>

      {/* Alerte affichée UNIQUEMENT lorsqu'une recherche active trouve des profils recherchés sans GPS */}
      {(searchText.trim() ||
        (isTalents ? selectedTrade !== "Tous les métiers" : Boolean(selectedRecruiterId))) &&
        (autoListNotice || (viewMode === "map" && stats.offGpsCount > 0 && items.length > 0)) && (
          <div className="rounded-xl bg-amber-50 border border-amber-300/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Info className="h-4 w-4 text-amber-600 shrink-0" />
              <span className="font-bold leading-snug text-[11px] sm:text-xs">
                {autoListNotice
                  ? `${items.length} personne(s) recherchée(s) trouvée(s) sans GPS actif — affichées sur la liste pour les contacter.`
                  : `${stats.offGpsCount} profil(s) recherché(s) sans GPS actif — visibles sur la liste pour les contacter.`}
              </span>
            </div>
            {viewMode === "map" && (
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className="btn-modern btn-primary rounded-lg px-3 py-1 text-[11px] font-extrabold shrink-0"
              >
                Voir la liste ({items.length})
              </button>
            )}
          </div>
        )}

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
                  {isTalents ? `Résultats (${items.length})` : `Recruteurs (${items.length})`}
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
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {stats.connectedCount ?? 0} en ligne • {stats.gpsActiveCount ?? stats.onlineCount} GPS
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
                    onClick={() => setRadiusIndex(RADIUS_OPTIONS.length - 1)}
                    className="mt-3 rounded-xl bg-brand-600 text-white text-xs font-bold px-4 py-2 hover:bg-brand-700"
                  >
                    Élargir à 700 km (Tout le Sénégal)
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
                          <span
                            title={item.isConnected ? "En ligne maintenant" : "Hors ligne"}
                            className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                              item.isConnected ? "bg-emerald-500" : "bg-amber-500"
                            }`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="text-sm font-extrabold text-slate-900 truncate flex items-center gap-1">
                              <span>{item.fullName}</span>
                              {item.isVerified && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                              )}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                                item.isConnected
                                  ? "bg-emerald-50 text-brand-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  item.isConnected ? "bg-emerald-500" : "bg-amber-500"
                                }`}
                              />
                              {item.isConnected ? "En ligne" : "Hors ligne"}
                            </span>
                          </div>

                          <p className="text-[10px] sm:text-[11px] font-bold text-brand-700 truncate mt-0.5 flex items-center gap-1.5">
                            <span className="truncate">
                              {isTalents ? item.title : item.companyName}
                            </span>
                            {!item.isOnline && (
                              <span className="rounded-full bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 shrink-0">
                                Sans GPS
                              </span>
                            )}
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
                                className="btn-modern btn-glass rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold"
                              >
                                Profil
                              </Link>
                              <Link
                                href={`/messages?peerId=${item.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="btn-modern btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-extrabold"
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
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-white animate-pulse border border-slate-200/70" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center border border-slate-200/80 shadow-card space-y-3">
          <MapPin className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="text-sm font-extrabold text-slate-800">
            Aucun {isTalents ? "talent" : "recruteur"} trouvé pour cette recherche.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchText("");
              setSelectedTrade("Tous les métiers");
              setSelectedRecruiterId("");
              setRadiusIndex(RADIUS_OPTIONS.length - 1);
            }}
            className="btn-modern btn-primary rounded-xl px-4 py-2 text-xs font-extrabold"
          >
            Réinitialiser les filtres
          </button>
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
                    <div className="relative shrink-0">
                      <img
                        src={item.avatarUrl || ""}
                        alt={item.fullName}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                      <span
                        title={item.isConnected ? "En ligne maintenant" : "Hors ligne"}
                        className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                          item.isConnected ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1 truncate">
                        <span className="truncate">{item.fullName}</span>
                        {item.isVerified && (
                          <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                        )}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <p className="text-[10px] sm:text-[11px] font-bold text-brand-700 truncate max-w-[200px]">
                          {isTalents ? item.title : item.companyName}
                        </p>
                        {!item.isOnline && (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800 whitespace-nowrap">
                            GPS non activé
                          </span>
                        )}
                      </div>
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
                    className="btn-modern btn-glass rounded-xl px-3 py-1.5 text-xs font-extrabold"
                  >
                    Profil
                  </Link>
                  <Link
                    href={`/messages?peerId=${item.id}`}
                    className="btn-modern btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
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
