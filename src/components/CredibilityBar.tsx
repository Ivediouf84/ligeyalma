"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Award, CheckCircle2, Circle, ChevronDown, ChevronUp, Crown, ArrowRight } from "lucide-react";
import type { CredibilityResult } from "@/lib/credibility";

export function CredibilityBar({ credibility }: { credibility: CredibilityResult }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/80 shadow-card space-y-3">
      {/* Top Row: always keeps score cleanly right-aligned on mobile & desktop */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`h-9 w-9 sm:h-10 sm:w-10 rounded-xl flex items-center justify-center shrink-0 ${
              credibility.isCertifiedCredible
                ? "bg-emerald-100 text-brand-700"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            <Award className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              Crédibilité &amp; Certification
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              {credibility.isCertifiedCredible
                ? "Profil certifié crédible"
                : "Atteignez 85 % pour être certifié"}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span
            className={`text-xl sm:text-2xl font-extrabold leading-none ${
              credibility.score >= 85
                ? "text-brand-600"
                : credibility.score >= 50
                ? "text-amber-600"
                : "text-rose-600"
            }`}
          >
            {credibility.score}%
          </span>
        </div>
      </div>

      {/* Sleek Animated Progress Bar */}
      <div className="h-2.5 sm:h-3 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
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

      {/* Bottom Row: collapsible button + clean status pill */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-[11px] sm:text-xs font-bold text-slate-700 transition"
        >
          <span>Effectivité du compte</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-brand-600" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-brand-600" />
          )}
        </button>

        <span
          className={`text-[11px] font-bold truncate ${
            credibility.isCertifiedCredible ? "text-brand-700" : "text-slate-500"
          }`}
        >
          {credibility.levelLabel}
        </span>
      </div>

      {/* Hidden by default — opens on click */}
      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2.5 border-t border-slate-100">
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

      {credibility.requiresSubscription && (
        <div className="rounded-xl bg-slate-950 text-white p-3 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 text-xs">
            <Crown className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-snug">
              Quota gratuit épuisé : profil redescendu à <strong>90 %</strong>. Abonnez-vous pour
              retrouver <strong>100 %</strong> et rester visible.
            </p>
          </div>
          <Link
            href="/abonnement?reason=quota"
            className="btn-modern btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-3.5 py-2 text-[11px] font-extrabold whitespace-nowrap shrink-0"
          >
            <span>Compléter mon profil (100 %)</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
