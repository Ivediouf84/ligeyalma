"use client";

import React, { useEffect, useState } from "react";

const SPLASH_KEY = "ligeyalma_splash_shown_v3";

/**
 * Écran d'ouverture rapide affichant le logo officiel Ligéyalma au lancement de l'application.
 */
export function AppSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (sessionStorage.getItem(SPLASH_KEY) === "1") return;
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      return;
    }

    setVisible(true);
    const fadeTimer = window.setTimeout(() => setFading(true), 650);
    const hideTimer = window.setTimeout(() => setVisible(false), 1000);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-gradient-to-br from-[#062514] via-[#0b4723] to-[#16a34a] transition-opacity duration-300 pointer-events-none ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="h-32 w-32 sm:h-40 sm:w-40 rounded-full bg-white p-1.5 shadow-2xl ring-4 ring-emerald-300/40">
        <img
          src="/icons/icon-512.png?v=3"
          alt="Ligéyalma"
          className="h-full w-full rounded-full object-cover"
        />
      </div>
      <p className="mt-4 text-xl font-extrabold tracking-tight text-white">
        Ligéyal<span className="text-emerald-300">ma</span>
      </p>
      <p className="mt-1 text-xs font-semibold text-emerald-100/90">
        Connecter • Trouver • Réussir
      </p>
    </div>
  );
}
