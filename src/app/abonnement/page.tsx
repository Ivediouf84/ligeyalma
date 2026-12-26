"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight, AlertTriangle } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { LIGEYALMA_PLANS } from "@/lib/senegal";

const FREE_PLAN = {
  code: "FREE",
  name: "Plan Gratuit",
  audience: "Pour démarrer gratuitement",
  badge: "0 FCFA",
  description: "Découvrez Ligéyalma sans engagement. Au-delà des limites, passez à un Pass illimité.",
  features: [
    "3 publications (offres & besoins) par mois",
    "10 messages envoyés",
    "10 devis / candidatures",
    "10 favoris enregistrés",
    "Accès à la carte des 14 régions",
  ],
};

export default function AbonnementPage() {
  const { user } = useAuth();
  const [quotaReason, setQuotaReason] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setQuotaReason(params.get("reason") === "quota");
    }
  }, []);

  if (user?.isAdmin) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-2xl bg-white p-8 border border-brand-200 shadow-card text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Compte Administrateur</h1>
        <p className="text-sm text-slate-600">
          Les comptes Administrateurs disposent d&apos;un accès illimité sans abonnement. Gérez les
          tarifs et paramètres depuis votre tableau de bord Administration.
        </p>
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-5 py-2.5"
        >
          <span>Ouvrir Administration</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-2 space-y-5 animate-fade-in-up">
      <div className="rounded-3xl bg-gradient-to-r from-[#062514] via-[#0e6f32] to-[#16a34a] p-5 sm:p-6 text-white shadow-card">
        <h1 className="text-xl sm:text-2xl font-extrabold">
          Forfaits &amp; Abonnements Ligéyalma Sénégal
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-emerald-50/90 max-w-2xl">
          Démarrez gratuitement avec 3 publications/mois, puis passez à{" "}
          <strong>1 000 FCFA / mois</strong>, <strong>2 000 FCFA / 5 mois</strong> ou{" "}
          <strong>5 000 FCFA</strong> via Wave ou Orange Money pour débloquer votre profil à 100 %
          en illimité.
        </p>
      </div>

      {quotaReason && (
        <div className="rounded-2xl bg-slate-950 text-white p-4 border border-emerald-500/45 flex items-start gap-3 shadow-card">
          <AlertTriangle className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm space-y-0.5">
            <p className="font-black">
              Quota gratuit épuisé — Votre profil est redescendu à 90 %
            </p>
            <p className="text-slate-300">
              Choisissez un abonnement ci-dessous (<strong>1 000 FCFA / mois</strong> ou{" "}
              <strong>2 000 FCFA pour 5 mois</strong>) pour repasser à <strong>100 %</strong> et
              rester visible sur la plateforme.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-stretch">
        {/* 1. Plan Gratuit */}
        <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-card flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {FREE_PLAN.audience}
            </p>
            <h2 className="mt-1 text-lg font-extrabold text-slate-900">{FREE_PLAN.name}</h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{FREE_PLAN.description}</p>

            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-3xl font-extrabold text-slate-950">{FREE_PLAN.badge}</span>
              <span className="text-xs font-semibold text-slate-500">/ démarrage</span>
            </div>

            <ul className="mt-5 space-y-2.5">
              {FREE_PLAN.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href={user ? "/carte-talents" : "/inscription"}
            className="mt-6 w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-extrabold border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 transition"
          >
            <span>{user?.plan === "FREE" ? "Plan actuel" : "Commencer"}</span>
          </Link>
        </div>

        {/* 2, 3, 4. Paid Plans: 1 000 F / 1 000 F / 5 000 F */}
        {LIGEYALMA_PLANS.map((plan) => {
          const isCurrent = user?.plan === plan.code;
          return (
            <div
              key={plan.code}
              className={`rounded-2xl bg-white p-5 border flex flex-col justify-between shadow-card relative ${
                plan.popular
                  ? "border-brand-500 ring-2 ring-brand-500/20"
                  : "border-slate-200/90"
              }`}
            >
              {plan.popular && (
                <span className="absolute -top-3 right-4 rounded-full bg-brand-600 px-3 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
                  Populaire
                </span>
              )}

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                  {plan.audience}
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-slate-900">{plan.name}</h2>
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{plan.description}</p>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-2xl sm:text-3xl font-extrabold text-slate-950">
                    {plan.badge}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {plan.periodLabel}
                  </span>
                </div>

                <ul className="mt-5 space-y-2.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={`/paiement?plan=${plan.code}`}
                className={`btn-modern mt-6 w-full inline-flex items-center justify-center gap-1.5 rounded-2xl py-3.5 text-sm font-extrabold ${
                  plan.popular ? "btn-primary" : "btn-dark"
                }`}
              >
                <span>{isCurrent ? `Renouveler (${plan.badge})` : `Payer ${plan.badge}`}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
