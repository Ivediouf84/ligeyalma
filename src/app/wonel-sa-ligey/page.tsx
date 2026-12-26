"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  ImagePlus,
  Trash2,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";
import { CredibilityBar } from "@/components/CredibilityBar";
import { computeProfileCredibility, isFreeQuotaExhausted } from "@/lib/credibility";
import { compressImageToDataUrl } from "@/lib/image-compress";

export default function WonelSaLigeyPage() {
  const { user, isAuthenticated, loading: authLoading, quota, refreshUser } = useAuth();
  const [isOnline, setIsOnline] = useState(false);
  const [portfolioImage1, setPortfolioImage1] = useState<string | null>(null);
  const [portfolioImage2, setPortfolioImage2] = useState<string | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<1 | 2 | null>(null);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [gpsActivatedMsg, setGpsActivatedMsg] = useState<string | null>(null);

  const slot1InputRef = useRef<HTMLInputElement | null>(null);
  const slot2InputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) return;
    setIsOnline(Boolean(user.isOnline));
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setPortfolioImage1(data.portfolioImage1 ?? null);
        setPortfolioImage2(data.portfolioImage2 ?? null);
      })
      .catch(() => {});
  }, [user]);

  const isTalentCapable = user?.role === "TALENT" || user?.role === "BOTH";
  const quotaExhausted = useMemo(() => isFreeQuotaExhausted(quota), [quota]);

  const credibility = useMemo(
    () =>
      computeProfileCredibility({
        role: user?.role,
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
        companyName: user?.recruiterProfile?.companyName,
        sector: user?.recruiterProfile?.sector,
        companyDescription: user?.recruiterProfile?.description,
        quotaExhausted,
      }),
    [user, portfolioImage1, portfolioImage2, quotaExhausted]
  );

  const handleWorkPhotoUpload = async (
    slot: 1 | 2,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    setPhotoError(null);
    setPhotoMsg(null);
    setUploadingSlot(slot);

    const prev1 = portfolioImage1;
    const prev2 = portfolioImage2;

    try {
      const compressed = await compressImageToDataUrl(file, 720, 540, 0.72);

      if (isTalentCapable) {
        if (slot === 1) setPortfolioImage1(compressed);
        else setPortfolioImage2(compressed);

        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            talentProfile:
              slot === 1
                ? { portfolioImage1: compressed }
                : { portfolioImage2: compressed },
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setPortfolioImage1(prev1);
          setPortfolioImage2(prev2);
          setPhotoError(data.error || "Impossible d'enregistrer votre photo.");
          return;
        }
        await refreshUser();
        setPhotoMsg(
          "Photo ajoutée ! Elle est visible ici et directement sur « Images de vos réalisations » de votre profil."
        );
      } else {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ avatarUrl: compressed }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setPhotoError(data.error || "Impossible d'enregistrer votre photo.");
          return;
        }
        await refreshUser();
        setPhotoMsg("Photo professionnelle enregistrée directement dans votre profil !");
      }
    } catch (err) {
      setPortfolioImage1(prev1);
      setPortfolioImage2(prev2);
      setPhotoError(err instanceof Error ? err.message : "Erreur lors du traitement de l'image.");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleRemoveWorkPhoto = async (slot: 1 | 2) => {
    if (!isTalentCapable) return;
    setPhotoError(null);
    setPhotoMsg(null);
    setUploadingSlot(slot);

    const prev = slot === 1 ? portfolioImage1 : portfolioImage2;
    if (slot === 1) setPortfolioImage1(null);
    else setPortfolioImage2(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          talentProfile:
            slot === 1 ? { portfolioImage1: null } : { portfolioImage2: null },
        }),
      });
      if (!res.ok) {
        if (slot === 1) setPortfolioImage1(prev);
        else setPortfolioImage2(prev);
        setPhotoError("Impossible de supprimer cette photo.");
        return;
      }
      await refreshUser();
      setPhotoMsg(`Photo n°${slot} retirée de votre profil.`);
    } catch {
      if (slot === 1) setPortfolioImage1(prev);
      else setPortfolioImage2(prev);
      setPhotoError("Erreur réseau lors de la suppression.");
    } finally {
      setUploadingSlot(null);
    }
  };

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
          Connectez-vous ou inscrivez-vous pour activer votre GPS en vert, publier une photo au
          boulot et compléter votre profil à 100 %.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link
            href="/inscription"
            className="btn-modern btn-primary rounded-2xl px-5 py-3 text-sm font-extrabold"
          >
            Créer mon compte
          </Link>
          <Link
            href="/connexion"
            className="btn-modern btn-noir rounded-2xl px-5 py-3 text-sm font-extrabold"
          >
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
          Montrez votre travail &amp; soyez visible immédiatement !
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-emerald-50/95 leading-relaxed max-w-2xl">
          Activez votre GPS (du rouge au vert), ajoutez une photo de vous au boulot ou d&apos;une
          réalisation, et complétez vos infos pour atteindre <strong>100 %</strong> de crédibilité.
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

      {/* Step 2: Moi au boulot ou ma réalisation (Synchronized with Images des réalisations du profil) */}
      <section className="rounded-3xl bg-white p-5 sm:p-6 border border-slate-200/90 shadow-card space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-sm text-white shrink-0 ${
                portfolioImage1 || portfolioImage2 ? "bg-brand-600" : "bg-slate-900"
              }`}
            >
              2
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                Moi au boulot ou ma réalisation
              </h2>
              <p className="text-xs text-slate-500">
                Toute image insérée ici est automatiquement ajoutée aux images de réalisations de
                votre profil (et vos images déjà enregistrées apparaissent ici).
              </p>
            </div>
          </div>
        </div>

        {photoMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-brand-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
            <span>{photoMsg}</span>
          </div>
        )}

        {photoError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
            {photoError}
          </div>
        )}

        {isTalentCapable ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              {
                slot: 1 as const,
                title: "Moi au boulot / Réalisation n°1 (+15 %)",
                src: portfolioImage1,
                inputRef: slot1InputRef,
              },
              {
                slot: 2 as const,
                title: "Moi au boulot / Réalisation n°2 (+10 %)",
                src: portfolioImage2,
                inputRef: slot2InputRef,
              },
            ].map((item) => (
              <div
                key={item.slot}
                className="rounded-2xl border-2 border-dashed border-slate-300 hover:border-brand-500 bg-slate-50/70 p-3 flex flex-col justify-between gap-2.5 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800 truncate">
                    {item.title}
                  </span>
                  {item.src && (
                    <button
                      type="button"
                      disabled={uploadingSlot !== null}
                      onClick={() => handleRemoveWorkPhoto(item.slot)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 px-2 py-1 text-[11px] font-bold shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Supprimer</span>
                    </button>
                  )}
                </div>

                {item.src ? (
                  <img
                    src={item.src}
                    alt={item.title}
                    className="h-44 w-full rounded-xl object-contain bg-white border border-slate-200"
                  />
                ) : (
                  <div className="h-44 rounded-xl bg-white border border-slate-200 flex flex-col items-center justify-center text-slate-400 text-xs text-center p-3">
                    <ImagePlus className="h-8 w-8 mb-1.5 text-slate-300" />
                    <span className="font-semibold text-slate-500">Aucune photo ajoutée</span>
                    <span className="text-[11px]">Cliquez ci-dessous pour insérer une image</span>
                  </div>
                )}

                <input
                  ref={item.inputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleWorkPhotoUpload(item.slot, e)}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={uploadingSlot !== null}
                  onClick={() => item.inputRef.current?.click()}
                  className="btn-modern btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-70"
                >
                  {uploadingSlot === item.slot ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {uploadingSlot === item.slot
                      ? "Enregistrement..."
                      : item.src
                      ? "Changer cette image"
                      : "Insérer une image"}
                  </span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row items-center gap-4">
            <img
              src={user.avatarUrl || ""}
              alt={user.fullName}
              className="h-20 w-20 rounded-2xl object-cover bg-white border border-slate-200 shrink-0"
            />
            <div className="flex-1 text-center sm:text-left space-y-2">
              <p className="text-xs font-bold text-slate-800">
                Ajoutez votre photo professionnelle ou le logo de votre entreprise :
              </p>
              <input
                ref={slot1InputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleWorkPhotoUpload(1, e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingSlot !== null}
                onClick={() => slot1InputRef.current?.click()}
                className="btn-modern btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Insérer / changer ma photo</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Step 3: Profile Credibility Driven Directly by Inserted Profile Info */}
      <section className="rounded-3xl bg-white p-5 sm:p-6 border border-slate-200/90 shadow-card space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-sm text-white shrink-0 ${
                credibility.score === 100 ? "bg-brand-600" : "bg-slate-900"
              }`}
            >
              3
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
                  : "Chaque information ajoutée sur votre profil augmente ce pourcentage jusqu'à 100 %."}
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
            Crédibilité : {credibility.score} %
          </span>
        </div>

        <CredibilityBar credibility={credibility} />

        {/* Show checklist live even directly so users see which profile infos determine their % */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {credibility.items.map((item) => (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold border ${
                item.done
                  ? "bg-emerald-50 border-emerald-200 text-brand-800"
                  : "bg-slate-50 border-slate-200 text-slate-600"
              }`}
            >
              <span className="truncate">{item.label}</span>
              <span className="font-black shrink-0">
                {item.done ? `OK (+${item.points}%)` : `+${item.points}%`}
              </span>
            </div>
          ))}
        </div>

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
            {quotaExhausted ? (
              <Crown className="h-4.5 w-4.5 text-emerald-400" />
            ) : (
              <UserCheck className="h-4.5 w-4.5" />
            )}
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
