"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import Link from "next/link";
import {
  MapPin,
  Star,
  CheckCircle2,
  Eye,
  Send,
  Bookmark,
  LocateFixed,
  Plus,
  Minus,
  Briefcase,
  Building2,
  Footprints,
  X,
} from "lucide-react";
import { formatDistanceKm, formatRadiusLabel } from "@/lib/geo";
import { formatFCFA } from "@/lib/senegal";

export interface MapItem {
  id: string;
  mode: "talent" | "recruiter";
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
  city: string;
  neighborhood: string;
  lat: number;
  lng: number;
  isOnline: boolean;
  isConnected?: boolean;
  isVerified: boolean;
  plan: string;
  // Talent fields
  title?: string;
  category?: string;
  skills?: string[];
  hourlyRate?: number;
  availability?: string;
  // Recruiter fields
  companyName?: string;
  companyType?: string;
  sector?: string;
  activeNeeds?: number;
  // Shared
  ratingAvg: number;
  ratingCount: number;
  distanceKm: number;
  inRadius?: boolean;
  isFavorite: boolean;
}

interface SenegalMapProps {
  mode: "talents" | "recruiters";
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  items: MapItem[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onCenterChange: (lat: number, lng: number, label?: string) => void;
  onLocateMe: () => void;
  onToggleFavorite: (id: string) => void;
  locating?: boolean;
}

function createPinIcon(mode: "talents" | "recruiters", isSelected: boolean, isOnline: boolean) {
  const size = isSelected ? 46 : 38;
  const fill = isSelected ? "#0e6f32" : "#16a34a";
  const ring = isSelected ? "#f59e0b" : "#ffffff";

  const innerSvg =
    mode === "recruiters"
      ? `<path d="M12.5 15.5l2 2a1.5 1.5 0 002.1 0l3.4-3.4a1.5 1.5 0 000-2.1l-1.5-1.5-2.5 2.5-1.5-1.5 2.5-2.5-1-1a1.5 1.5 0 00-2.1 0l-3.4 3.4a1.5 1.5 0 000 2.1l2 2z" fill="#ffffff"/>`
      : `<circle cx="16" cy="12" r="3.4" fill="#ffffff"/><path d="M10.5 20.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;

  const html = `
    <div style="position:relative;width:${size}px;height:${size + 8}px;transform:translate(-50%,-100%);cursor:pointer;transition:transform 0.15s ease;">
      <svg viewBox="0 0 32 40" width="${size}" height="${size + 8}" style="filter:drop-shadow(0 4px 8px rgba(6,37,20,0.35));">
        <path d="M16 1C8.27 1 2 7.27 2 15c0 10.5 14 24 14 24s14-13.5 14-24C30 7.27 23.73 1 16 1z" fill="${fill}" stroke="${ring}" stroke-width="2.2"/>
        ${innerSvg}
      </svg>
      ${
        isOnline
          ? `<span style="position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:9999px;background:#22c55e;border:2px solid #fff;"></span>`
          : ""
      }
    </div>
  `;

  return L.divIcon({
    className: "ligeyalma-pin-wrapper",
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function SenegalMap({
  mode,
  centerLat,
  centerLng,
  radiusKm,
  items,
  selectedId,
  onSelect,
  onCenterChange,
  onLocateMe,
  onToggleFavorite,
  locating,
}: SenegalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);

  const selectedItem = items.find((i) => i.id === selectedId) || null;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
    });

    // Crisp street tiles (OpenStreetMap — 100% free, zero API key required)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onCenterChange(
        Math.round(e.latlng.lat * 10000) / 10000,
        Math.round(e.latlng.lng * 10000) / 10000,
        "Position choisie sur la carte"
      );
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update center marker and radius circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
    }
    const userIcon = L.divIcon({
      className: "ligeyalma-pin-wrapper",
      html: `<div class="ligeyalma-user-dot" style="transform:translate(-50%,-50%);"></div>`,
      iconSize: [0, 0],
    });
    userMarkerRef.current = L.marker([centerLat, centerLng], {
      icon: userIcon,
      zIndexOffset: 500,
    }).addTo(map);

    if (circleRef.current) {
      circleRef.current.remove();
    }

    const displayRadiusMeters = Math.min(radiusKm, 200) * 1000;
    const circle = L.circle([centerLat, centerLng], {
      radius: displayRadiusMeters,
      color: "#2563eb",
      weight: 2,
      opacity: 0.55,
      fillColor: "#3b82f6",
      fillOpacity: 0.12,
      dashArray: "6 6",
    }).addTo(map);
    circleRef.current = circle;

    if (radiusKm >= 500) {
      map.setView([14.4974, -14.4524], 7, { animate: true });
    } else {
      const bounds = circle.getBounds();
      const maxZ = radiusKm <= 0.5 ? 16 : radiusKm <= 2 ? 15 : 14;
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: maxZ, animate: true });
    }
  }, [centerLat, centerLng, radiusKm]);

  // Render profile pins ONLY for members who activated GPS (isOnline) and fall inside radius
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    items
      .filter((item) => item.isOnline && item.inRadius !== false)
      .forEach((item) => {
        const isSelected = item.id === selectedId;
        const marker = L.marker([item.lat, item.lng], {
          icon: createPinIcon(mode, isSelected, item.isOnline),
          zIndexOffset: isSelected ? 1000 : 100,
        });

      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        onSelect(item.id);
      });

      marker.addTo(layer);
    });
  }, [items, selectedId, mode, onSelect]);

  // Pan smoothly to selected marker only if it has an active GPS pin on the map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedItem || !selectedItem.isOnline || selectedItem.inRadius === false) {
      return;
    }
    map.panTo([selectedItem.lat, selectedItem.lng], { animate: true, duration: 0.45 });
  }, [selectedItem]);

  return (
    <div className="relative w-full h-[420px] sm:h-[520px] lg:h-[600px] rounded-2xl overflow-hidden border border-slate-200/90 shadow-card bg-sky-100">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-right helper pill */}
      <div className="absolute top-3 right-3 z-[400] hidden sm:flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm border border-slate-200">
        <span className="h-2.5 w-2.5 rounded-full bg-blue-600 animate-pulse" />
        <span>
          Rayon actif :{" "}
          <strong className="text-brand-700">{formatRadiusLabel(radiusKm)}</strong>{" "}
          • Cliquez sur la carte pour déplacer la zone
        </span>
      </div>

      {/* Bottom-left Zoom & GPS controls (matching mockups) */}
      <div className="absolute bottom-4 left-4 z-[400] flex flex-col gap-2">
        <div className="flex flex-col rounded-xl bg-white shadow-md border border-slate-200 overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            className="p-2.5 hover:bg-slate-50 text-slate-700 border-b border-slate-100 transition"
            title="Zoomer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            className="p-2.5 hover:bg-slate-50 text-slate-700 transition"
            title="Dézoomer"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onLocateMe}
          disabled={locating}
          className="p-2.5 rounded-xl bg-white hover:bg-brand-50 text-brand-700 shadow-md border border-slate-200 transition"
          title="Ma position GPS actuelle"
        >
          <LocateFixed className={`h-4 w-4 ${locating ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Floating Selected Profile Card Overlay (exact style from Ligéyalma mockups!) */}
      {selectedItem && (
        <div className="absolute bottom-4 right-4 left-16 sm:left-auto sm:w-[340px] z-[500] rounded-2xl bg-white p-4 shadow-popup border border-slate-200/90 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="absolute top-3 right-3 p-1 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-start gap-3">
            <div className="relative shrink-0">
              <img
                src={selectedItem.avatarUrl || ""}
                alt={selectedItem.fullName}
                loading="lazy"
                decoding="async"
                className="h-14 w-14 rounded-full object-cover ring-2 ring-brand-500/30"
              />
              {selectedItem.isOnline && (
                <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-brand-500 ring-2 ring-white" />
              )}
            </div>

            <div className="min-w-0 flex-1 pr-5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  {selectedItem.fullName}
                </h3>
                {selectedItem.isOnline && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                    En ligne
                  </span>
                )}
              </div>

              {selectedItem.isVerified && (
                <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-brand-600">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {selectedItem.mode === "recruiter"
                      ? "Recruteur vérifié"
                      : "Talent vérifié Ligéyalma"}
                  </span>
                </p>
              )}

              <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                {selectedItem.mode === "recruiter" ? (
                  <>
                    <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{selectedItem.companyName}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Secteur : {selectedItem.sector}</span>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <Briefcase className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{selectedItem.title}</span>
                    </p>
                    <p className="text-xs font-bold text-brand-700">
                      Tarif : {formatFCFA(selectedItem.hourlyRate ?? 0)}
                    </p>
                  </>
                )}

                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>
                    {selectedItem.city}, {selectedItem.neighborhood}
                  </span>
                </p>

                <p className="flex items-center gap-1.5 text-brand-700 font-semibold">
                  <Footprints className="h-3.5 w-3.5 shrink-0" />
                  <span>À {formatDistanceKm(selectedItem.distanceKm)} de vous</span>
                </p>
              </div>
            </div>
          </div>

          {/* Rating row */}
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`h-3.5 w-3.5 ${
                    n <= Math.round(selectedItem.ratingAvg)
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-200"
                  }`}
                />
              ))}
              <span className="ml-1 text-xs font-bold text-slate-900">
                {selectedItem.ratingAvg.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500">
                ({selectedItem.ratingCount} avis)
              </span>
            </div>

            <button
              type="button"
              onClick={() => onToggleFavorite(selectedItem.id)}
              className={`p-1.5 rounded-lg border transition ${
                selectedItem.isFavorite
                  ? "bg-amber-50 border-amber-300 text-amber-600"
                  : "border-slate-200 text-slate-500 hover:bg-slate-50"
              }`}
              title="Enregistrer en favori"
            >
              <Bookmark
                className={`h-4 w-4 ${selectedItem.isFavorite ? "fill-amber-500" : ""}`}
              />
            </button>
          </div>

          {/* Action buttons */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              href={`/utilisateurs/${selectedItem.id}`}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2 text-xs font-bold text-slate-700 transition"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Voir profil</span>
            </Link>
            <Link
              href={`/messages?peerId=${selectedItem.id}`}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 py-2 text-xs font-bold text-white shadow-sm transition"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Contacter</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
