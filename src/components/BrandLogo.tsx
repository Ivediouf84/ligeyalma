"use client";

import React from "react";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <img
        src="/logo-ligeyalma.jpg"
        alt="Logo Ligéyalma"
        decoding="async"
        className="h-11 w-11 shrink-0 rounded-full object-cover bg-white ring-2 ring-brand-500/25 shadow-sm"
      />
      {!compact && (
        <div className="leading-none">
          <div className="flex items-baseline text-[22px] font-extrabold tracking-tight">
            <span className="text-slate-950">Ligéyal</span>
            <span className="text-brand-600">ma</span>
          </div>
          <p className="mt-0.5 text-[10px] font-semibold tracking-wide text-slate-500">
            Connecter <span className="text-brand-600">•</span> Trouver{" "}
            <span className="text-brand-600">•</span> Réussir
          </p>
        </div>
      )}
    </div>
  );
}
