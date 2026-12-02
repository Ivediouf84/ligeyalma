"use client";

import React, { useState } from "react";
import { MapPin, MapPinOff, Loader2, ShieldAlert, Radio } from "lucide-react";

interface AvailabilityToggleProps {
  isAvailable: boolean;
  onStatusChanged: (nextAvailable: boolean, lat?: number, lng?: number) => void;
}

export function AvailabilityToggle({
  isAvailable,
  onStatusChanged,
}: AvailabilityToggleProps) {
  const [checkingGps, setCheckingGps] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);

  const handleToggle = async () => {
    setErrorMsg(null);

    // Turning OFF (Vert -> Rouge) is immediate
    if (isAvailable) {
      setCheckingGps(true);
      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isOnline: false }),
        });
        if (res.ok) {
          onStatusChanged(false);
        } else {
          setErrorMsg("Impossible de mettre à jour votre statut.");
        }
      } catch {
        setErrorMsg("Erreur réseau lors de la mise à jour.");
      } finally {
        setCheckingGps(false);
      }
      return;
    }

    // Turning ON (Rouge -> Vert): FORCE geolocation permission & live GPS fix first!
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMsg(
        "Localisation obligatoire : votre navigateur ne prend pas en charge la géolocalisation GPS."
      );
      return;
    }

    setCheckingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        try {
          const res = await fetch("/api/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              isOnline: true,
              lat,
              lng,
            }),
          });
          if (res.ok) {
            setGpsCoords({ lat, lng });
            onStatusChanged(true, lat, lng);
          } else {
            const data = await res.json().catch(() => ({}));
            setErrorMsg(data.error || "Erreur lors de l'activation du statut Disponible.");
          }
        } catch {
          setErrorMsg("Erreur réseau lors de l'enregistrement de votre position GPS.");
        } finally {
          setCheckingGps(false);
        }
      },
      (geoErr) => {
        setCheckingGps(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setErrorMsg(
            "Localisation refusée ! Vous devez obligatoirement autoriser l'accès à votre position GPS dans le navigateur avant de pouvoir passer en Disponible (Vert)."
          );
        } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
          setErrorMsg(
            "Position GPS introuvable. Activez la localisation sur votre appareil puis réessayez pour passer en Disponible."
          );
        } else {
          setErrorMsg(
            "Délai GPS dépassé. Vérifiez que votre localisation est activée puis cliquez à nouveau sur le bouton."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  };

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={handleToggle}
        disabled={checkingGps}
        className={`w-full rounded-2xl p-5 text-white shadow-md transition-all duration-200 flex items-center justify-between gap-4 border-2 ${
          isAvailable
            ? "bg-gradient-to-r from-[#128a3d] via-[#16a34a] to-[#22c55e] border-emerald-300/60 hover:brightness-105 shadow-glow"
            : "bg-gradient-to-r from-red-700 via-red-600 to-rose-600 border-rose-300/50 hover:brightness-105"
        } ${checkingGps ? "opacity-85 cursor-wait" : "cursor-pointer"}`}
      >
        <div className="flex items-center gap-4 text-left">
          <div
            className={`h-14 w-14 rounded-2xl flex items-center justify-center shrink-0 ${
              isAvailable ? "bg-white/20" : "bg-black/15"
            }`}
          >
            {checkingGps ? (
              <Loader2 className="h-7 w-7 animate-spin text-white" />
            ) : isAvailable ? (
              <Radio className="h-7 w-7 text-white animate-pulse" />
            ) : (
              <MapPinOff className="h-7 w-7 text-white" />
            )}
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
              Statut de disponibilité sur la carte
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              {checkingGps
                ? "Activation GPS..."
                : isAvailable
                ? "DISPONIBLE"
                : "INDISPONIBLE"}
            </p>
            <p className="text-xs text-white/90 mt-0.5 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {checkingGps
                ? "Veuillez autoriser la localisation dans votre navigateur..."
                : isAvailable
                ? gpsCoords
                  ? `Localisation GPS active (${gpsCoords.lat}, ${gpsCoords.lng}) • Cliquez pour passer Indisponible`
                  : "Localisation GPS active • Visible en vert sur la carte — Cliquez pour désactiver"
                : "Localisation GPS requise — Cliquez ici pour activer votre position et passer Disponible"}
            </p>
          </div>
        </div>

        {/* Visual Toggle Switch Pill */}
        <div
          className={`hidden sm:flex h-10 w-20 shrink-0 items-center rounded-full p-1 transition-colors ${
            isAvailable ? "bg-white/30 justify-end" : "bg-black/25 justify-start"
          }`}
        >
          <span className="h-8 w-8 rounded-full bg-white shadow-md" />
        </div>
      </button>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-300 px-4 py-3 text-xs font-bold text-rose-800 flex items-start gap-2.5">
          <ShieldAlert className="h-4.5 w-4.5 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
