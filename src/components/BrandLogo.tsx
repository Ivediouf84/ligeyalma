"use client";

import React from "react";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-sm">
        <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none">
          <circle cx="20" cy="12" r="5" fill="#ffffff" />
          <circle cx="10.5" cy="15.5" r="3.5" fill="#bbf7d0" />
          <circle cx="29.5" cy="15.5" r="3.5" fill="#bbf7d0" />
          <path
            d="M11 31c0-5 4-8.5 9-8.5s9 3.5 9 8.5"
            stroke="#ffffff"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M5 30c0-3.3 2.3-5.8 5.5-6.2M35 30c0-3.3-2.3-5.8-5.5-6.2"
            stroke="#bbf7d0"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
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
