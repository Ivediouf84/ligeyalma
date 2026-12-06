"use client";

import React from "react";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5 select-none min-w-0">
      <img
        src="/logo-ligeyalma.jpg?v=3"
        alt="Logo Ligéyalma"
        decoding="async"
        className="h-8 w-8 sm:h-10 sm:w-10 shrink-0 rounded-full object-cover bg-white ring-2 ring-brand-500/25 shadow-sm"
      />
      {!compact && (
        <div className="leading-none min-w-0">
          <div className="flex items-baseline text-base sm:text-[20px] font-extrabold tracking-tight">
            <span className="text-slate-950">Ligéyal</span>
            <span className="text-brand-600">ma</span>
          </div>
          <p className="hidden sm:block mt-0.5 text-[10px] font-semibold tracking-wide text-slate-500">
            Connecter <span className="text-brand-600">•</span> Trouver{" "}
            <span className="text-brand-600">•</span> Réussir
          </p>
        </div>
      )}
    </div>
  );
}
