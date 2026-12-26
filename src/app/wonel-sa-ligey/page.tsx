"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Radio,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Crown,
  UserCheck,
  ShieldCheck,
  Eye,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";
import { CredibilityBar } from "@/components/CredibilityBar";
import { computeProfileCredibility, isFreeQuotaExhausted } from "@/lib/credibility";

export default function WonelSaLigeyPage() {
  const { user, isAuthenticated, loading: authLoading, quota, refreshUser } = useAuth();
  const [isOnline, setIsOnline] = useState(false);
  const [portfolioImage1, setPortfolioImage1] = useState<string | null>(null);
  const [portfolioImage2, setPortfolioImage2] = useState<string | null>(null);
  const [gpsActivatedMsg, setGpsActivatedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setIsOnline(Boolean(user.isOnline));
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setPortfolioImage1(data.portfolioImage1 || null);
        setPortfolioImage2(data.portfolioImage2 || null);
      })
      .catch(() => {});
  }, [user]);

  const quotaExhausted = useMemo(() => isFreeQuotaExhausted(quota), [quota]);

  const credibility = useMemo(
    () =>
      computeProfileCredibility({
        avatarUrl: user?.avatarUrl,
        phone: user?.phone,
        fullName: user?.fullName,
        jobTitle: user?.talentProfile?.title,
        skills: user?.talentProfile?.skills,
        bio: user?.talentProfile?.bio,
        experienceYears: user?.talentProfile?.experienceYears,
        achievements: user?.talentProfile?.achievements,
        portfolioImage1: portfolioImage1 ?? user?.talentProfile?.portfolioImage1,
        portfolioImage2: portfolioImage2 ?? user?.talentProfile?.portfolioImage2,
        quotaExhausted,
      }),
    [user, portfolioImage1, portfolioImage2, quotaExhausted]
  );

  if (authLoading) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-4">
        <div className="h-36 rounded-3xl bg-white/80 animate-pulse" />
        <div className="h-48 rounded-3xl bg-white/80 animate-pulse" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-lg mx-auto mt-10 rounded-3xl bg-white p-7 border border-emerald-200 shadow-card text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-950 text-emerald-400 flex items-center justify-center">
          <Radio className="h-7 w-7 animate-pulse" />
        </div>
        <h1 className="text-xl font-black text-slate-900">Wonel sa ligey</h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Connectez-vous ou inscrivez-vous pour activer votre GPS en vert et compléter votre profil à
          100 % afin d&apos;être vu par les recruteurs et chercheurs de travailleurs.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link href="/inscription" className="btn-modern btn-primary rounded-2xl px-5 py-3 text-sm font-extrabold">
            Créer mon compte
          </Link>
          <Link href="/connexion" className="btn-modern btn-noir rounded-2xl px-5 py-3 text-sm font-extrabold">
            Se connecter
          </Link>
        </div>
      </div>
    );
  }

  const profileActionHref = quotaExhausted ? "/abonnement?reason=quota" : "/profil";

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in-up">
      {/* Header Banner — Green / White / Black */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#031d0e] via-[#095326] to-[#16a34a] p-5 sm:p-6 text-white shadow-card border border-emerald-300/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 py-1 text-[11px] font-extrabold text-white">
            <Radio className="h-3.5 w-3.5 text-emerald-300 animate-pulse" />
            Wonel sa ligey • Visibilité maximale
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${
              isOnline && credibility.score === 100
                ? "bg-white text-brand-800"
                : "bg-slate-950/75 text-white border border-white/25"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {isOnline && credibility.score === 100
              ? "Profil visible à 100 %"
              : "Actions requises pour 100 %"}
          </span>
        </div>

        <h1 className="mt-3 text-xl sm:text-2xl font-black tracking-tight">
          Rendez votre profil visible par tous les recruteurs et clients !
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-emerald-50/95 leading-relaxed max-w-2xl">
          Pour apparaître en priorité sur Ligéyalma et recevoir des appels et messages,{" "}
          <strong>activez votre GPS (du rouge au vert)</strong> et{" "}
          <strong>complétez votre profil à 100 %</strong>.
        </p>
      </div>

      {/* Step 1: GPS Activation Red -> Green */}
      <section className="rounded-3xl bg-white p-5 sm:p-6 border border-slate-200/90 shadow-card space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-sm text-white shrink-0 ${
                isOnline ? "bg-brand-600" : "bg-red-600 animate-pulse"
              }`}
            >
              1
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                Activez votre GPS sur la carte
              </h2>
              <p className="text-xs text-slate-500">
                {isOnline
                  ? "Votre bouton GPS est VERT : vous êtes visible sur la carte !"
                  : "Votre bouton est ROUGE : cliquez dessus pour l'activer en VERT."}
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
              isOnline
                ? "bg-emerald-100 text-brand-800 border border-emerald-200"
                : "bg-red-100 text-red-700 border border-red-200"
            }`}
          >
            {isOnline ? "GPS Vert actif" : "GPS Rouge inactif"}
          </span>
        </div>

        <AvailabilityToggle
          isAvailable={isOnline}
          onStatusChanged={async (nextAvailable, newLat, newLng) => {
            setIsOnline(nextAvailable);
            if (nextAvailable && typeof newLat === "number" && typeof newLng === "number") {
              setGpsActivatedMsg(
                `Bravo ! Votre GPS est maintenant VERT (${newLat}, ${newLng}) et visible sur la carte.`
              );
            } else {
              setGpsActivatedMsg(null);
            }
            await refreshUser();
          }}
        />

        {gpsActivatedMsg && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-brand-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
            <span>{gpsActivatedMsg}</span>
          </div>
        )}
      </section>

      {/* Step 2: Complete Profile 100% (or Subscribe if Free Quota Exhausted -> 90%) */}
      <section className="rounded-3xl bg-white p-5 sm:p-6 border border-slate-200/90 shadow-card space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-sm text-white shrink-0 ${
                credibility.score === 100 ? "bg-brand-600" : "bg-slate-900"
              }`}
            >
              2
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                Complétez votre profil à 100 %
              </h2>
              <p className="text-xs text-slate-500">
                {quotaExhausted
                  ? "Quota gratuit épuisé : votre profil est redescendu à 90 %."
                  : credibility.score === 100
                  ? "Votre profil est à 100 % ! Les recruteurs et clients peuvent tout consulter."
                  : "Ajoutez votre photo, métier, expériences et réalisations pour atteindre 100 %."}
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
              credibility.score === 100
                ? "bg-emerald-100 text-brand-800 border border-emerald-200"
                : "bg-slate-100 text-slate-800 border border-slate-300"
            }`}
          >
            Profil : {credibility.score} %
          </span>
        </div>

        <CredibilityBar credibility={credibility} />

        {quotaExhausted && (
          <div className="rounded-2xl bg-slate-950 text-white p-4 border border-emerald-500/40 space-y-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-black text-sm text-white">
                  Votre quota gratuit est épuisé — Profil ramené à 90 %
                </p>
                <p className="text-slate-300 leading-relaxed">
                  Pour repasser à <strong>100 %</strong> et rester visible auprès des recruteurs et
                  chercheurs de travailleurs, activez un abonnement (<strong>1 000 FCFA / mois</strong>{" "}
                  ou <strong>2 000 FCFA pour 5 mois</strong>).
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <Link
            href={profileActionHref}
            className={`btn-modern btn-sheen flex-1 inline-flex items-center justify-center gap-2 rounded-2xl font-black text-sm py-3.5 px-5 ${
              quotaExhausted ? "btn-noir border border-emerald-400/50" : "btn-primary"
            }`}
          >
            {quotaExhausted ? <Crown className="h-4.5 w-4.5 text-emerald-400" /> : <UserCheck className="h-4.5 w-4.5" />}
            <span>
              {quotaExhausted
                ? "Compléter mon profil (S'abonner pour 100 %)"
                : "Compléter mon profil"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/carte-talents"
            className="btn-modern btn-silver inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-xs sm:text-sm py-3.5 px-5"
          >
            <ShieldCheck className="h-4 w-4 text-brand-700" />
            <span>Voir la carte</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
