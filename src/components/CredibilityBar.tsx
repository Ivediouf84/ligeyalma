"use client";

import React, { useState } from "react";
import { Award, CheckCircle2, Circle, ChevronDown, ChevronUp } from "lucide-react";
import type { CredibilityResult } from "@/lib/credibility";

export function CredibilityBar({ credibility }: { credibility: CredibilityResult }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
              credibility.isCertifiedCredible
                ? "bg-emerald-100 text-brand-700"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Crédibilité &amp; Certification du profil
            </h2>
            <p className="text-xs text-slate-500">
              {credibility.isCertifiedCredible
                ? "Profil certifié crédible sur Ligéyalma."
                : "Atteignez au moins 85 % pour obtenir le badge Certifié Crédible."}
            </p>
          </div>
        </div>

        <div className="text-right">
          <span
            className={`text-2xl font-extrabold ${
              credibility.score >= 85
                ? "text-brand-600"
                : credibility.score >= 50
                ? "text-amber-600"
                : "text-rose-600"
            }`}
          >
            {credibility.score}%
          </span>
          <p className="text-[11px] font-bold text-slate-500">{credibility.levelLabel}</p>
        </div>
      </div>

      {/* Animated Progress Bar */}
      <div className="h-3.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            credibility.score >= 85
              ? "bg-gradient-to-r from-brand-600 to-emerald-400"
              : credibility.score >= 50
              ? "bg-gradient-to-r from-amber-500 to-amber-400"
              : "bg-gradient-to-r from-rose-600 to-rose-400"
          }`}
          style={{ width: `${credibility.score}%` }}
        />
      </div>

      {/* Small collapsible button under the progress bar */}
      <div className="pt-0.5">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 transition"
        >
          <span>Effectivité du compte</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-brand-600" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-brand-600" />
          )}
        </button>
      </div>

      {/* Hidden by default — opens on click */}
      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          {credibility.items.map((item) => (
            <div
              key={item.id}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border ${
                item.done
                  ? "bg-emerald-50/80 border-brand-200 text-brand-800"
                  : "bg-slate-50 border-slate-200/80 text-slate-500"
              }`}
            >
              {item.done ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-brand-600 shrink-0" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
              )}
              <span className="truncate flex-1">{item.label}</span>
              <span className="text-[10px] font-bold shrink-0">+{item.points}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
