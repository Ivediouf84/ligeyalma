"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  MapPin,
  Star,
  CheckCircle2,
  Send,
  Briefcase,
  Building2,
  Wallet,
  Clock,
  ShieldCheck,
  ArrowLeft,
  Flag,
  X,
  Check,
  MessageCircle,
  Phone,
} from "lucide-react";
import { formatFCFA } from "@/lib/senegal";
import { useAuth } from "@/components/AuthContext";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";
import { CredibilityBar } from "@/components/CredibilityBar";
import { computeProfileCredibility } from "@/lib/credibility";

const PROFILE_REPORT_REASONS = [
  "Arnaque / Demande d'argent suspecte",
  "Faux profil / Usurpation d'identité",
  "Harcèlement ou comportement abusif",
  "Propos injurieux ou inappropriés",
  "Spam / Publicité abusive",
  "Autre",
];

interface ProfileData {
  id: string;
  fullName: string;
  phone: string | null;
  hasPhone?: boolean;
  avatarUrl: string | null;
  city: string;
  neighborhood: string;
  isOnline: boolean;
  isConnected?: boolean;
  isVerified: boolean;
  role?: string;
  plan: string;
  quotaExhausted?: boolean;
  talentProfile?: {
    title: string;
    category: string;
    skills: string;
    bio: string;
    achievements?: string;
    portfolioImage1?: string | null;
    portfolioImage2?: string | null;
    hourlyRate: number;
    experienceYears: number;
    radiusKm: number;
    availability: string;
    completedJobs: number;
    responseRate: number;
    ratingAvg: number;
    ratingCount: number;
    paymentMethods: string;
  } | null;
  recruiterProfile?: {
    companyName: string;
    companyType: string;
    sector: string;
    description: string;
    activeNeeds: number;
    responseRate: number;
    ratingAvg: number;
    ratingCount: number;
  } | null;
  serviceRequests: {
    id: string;
    title: string;
    category: string;
    budgetMin: number;
    budgetMax: number;
    urgency: string;
    status: string;
    _count: { proposals: number };
  }[];
  reviewsReceived: {
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
    author: { id: string; fullName: string; avatarUrl: string | null; city: string };
  }[];
}

export default function UserProfileDetailPage() {
  const params = useParams();
  const id = String(params.id || "");
  const { user, refreshUser } = useAuth();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile report modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReasons, setReportReasons] = useState<string[]>([]);
  const [reportDetails, setReportDetails] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const res = await fetch(`/api/users/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProfile(data.user);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirmProfileReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (reportReasons.length === 0) {
      setReportError("Veuillez cocher au moins une raison.");
      return;
    }
    setReporting(true);
    setReportError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: profile.id,
          reasons: reportReasons,
          details: reportDetails.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReportError(data.error || "Erreur lors du signalement du profil.");
        return;
      }
      setShowReportModal(false);
      setReportReasons([]);
      setReportDetails("");
      setReportSuccess(
        data.message ||
          "Signalement transmis à l'administrateur Ligéyalma. Merci pour votre vigilance."
      );
    } catch {
      setReportError("Erreur réseau lors de l'envoi du signalement.");
    } finally {
      setReporting(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-white animate-pulse" />;
  }

  if (!profile) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center border border-slate-200">
        <p className="font-bold text-slate-800">Profil introuvable.</p>
        <Link href="/carte-talents" className="mt-3 inline-block text-sm text-brand-600 font-bold">
          ← Retour à la carte
        </Link>
      </div>
    );
  }

  const tp = profile.talentProfile;
  const rp = profile.recruiterProfile;
  const credibility = computeProfileCredibility({
    role: profile.role,
    avatarUrl: profile.avatarUrl,
    phone: profile.phone,
    hasPhone: profile.hasPhone,
    fullName: profile.fullName,
    jobTitle: tp?.title,
    skills: tp?.skills,
    bio: tp?.bio,
    experienceYears: tp?.experienceYears,
    achievements: tp?.achievements,
    portfolioImage1: tp?.portfolioImage1,
    portfolioImage2: tp?.portfolioImage2,
    companyName: rp?.companyName,
    sector: rp?.sector,
    companyDescription: rp?.description,
    quotaExhausted: Boolean(profile.quotaExhausted),
  });

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={tp ? "/carte-talents" : "/carte-recruteurs"}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" /> Retour à la carte
        </Link>
        <Link
          href="/offres"
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 px-3 py-1.5 text-xs font-extrabold transition"
        >
          <Briefcase className="h-3.5 w-3.5 text-amber-600" />
          <span>Offres &amp; Besoins</span>
        </Link>
      </div>

      {/* Grand Bouton Disponible (si c'est son propre profil) OU Grand Indicateur de statut */}
      {user?.id === profile.id ? (
        <AvailabilityToggle
          isAvailable={profile.isOnline}
          onStatusChanged={async (nextAvailable) => {
            setProfile((prev) => (prev ? { ...prev, isOnline: nextAvailable } : prev));
            await refreshUser();
          }}
        />
      ) : (
        <div
          className={`rounded-2xl px-5 py-4 text-white shadow-card flex items-center justify-between gap-3 ${
            profile.isOnline
              ? "bg-gradient-to-r from-[#128a3d] to-[#22c55e]"
              : "bg-gradient-to-r from-red-700 to-rose-600"
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`h-3.5 w-3.5 rounded-full bg-white ${
                profile.isOnline ? "animate-pulse" : "opacity-75"
              }`}
            />
            <div>
              <p className="text-lg font-extrabold tracking-tight leading-none">
                {profile.isOnline ? "DISPONIBLE" : "INDISPONIBLE"}
              </p>
              <p className="text-xs text-white/90 mt-1">
                {profile.isOnline
                  ? `Localisé en temps réel à ${profile.city}, ${profile.neighborhood}`
                  : "Cet utilisateur est actuellement indisponible"}
              </p>
            </div>
          </div>
          <Link
            href={`/messages?peerId=${profile.id}`}
            className="btn-modern rounded-xl bg-white text-brand-800 hover:bg-emerald-50 font-extrabold text-xs px-4 py-2 shrink-0 shadow-xs"
          >
            Contacter
          </Link>
        </div>
      )}

      {/* Top Pro Profile Header */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
        <div className="h-14 sm:h-16 bg-gradient-to-r from-[#062514] via-[#0e642d] to-[#16a34a]" />
        <div className="px-4 sm:px-6 pb-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-10 sm:-mt-11">
            <div className="flex flex-col items-center text-center sm:flex-row sm:items-end sm:text-left gap-3 sm:gap-4 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={profile.avatarUrl || ""}
                  alt={profile.fullName}
                  className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover bg-white ring-4 ring-white shadow-md"
                />
                <span
                  title={
                    profile.isConnected || user?.id === profile.id
                      ? "En ligne maintenant"
                      : "Connexion fermée (hors ligne)"
                  }
                  className={`absolute bottom-1 right-1 h-4 w-4 rounded-full ring-2 ring-white ${
                    profile.isConnected || user?.id === profile.id
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                  }`}
                />
              </div>

              <div className="min-w-0 sm:pb-1">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 truncate">
                  {profile.fullName}
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm font-bold text-brand-700 truncate">
                  {tp?.title || rp?.companyName}
                </p>

                <div className="mt-1.5 flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                  {credibility.isCertifiedCredible && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      <ShieldCheck className="h-3 w-3" /> Certifié Crédible ({credibility.score}%)
                    </span>
                  )}
                  {profile.isVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                      <CheckCircle2 className="h-3 w-3" /> Vérifié
                    </span>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-brand-600" />
                    {profile.city}, {profile.neighborhood}
                  </span>
                  <span className="flex items-center gap-1 font-bold text-slate-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {(tp?.ratingAvg || rp?.ratingAvg || 4.8).toFixed(1)} (
                    {tp?.ratingCount || rp?.ratingCount || 0} avis)
                  </span>
                  {tp && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      Rayon {tp.radiusKm} km
                    </span>
                  )}
                </div>
              </div>
            </div>

            {user && user.id !== profile.id && (
              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 w-full md:w-auto">
                <Link
                  href={`/messages?peerId=${profile.id}`}
                  prefetch={false}
                  className="btn-modern whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#0b6b2e] hover:bg-[#095926] text-white font-extrabold text-xs sm:text-sm px-4 sm:px-5 py-3 shadow-[0_6px_14px_-5px_rgba(11,107,46,0.5),inset_0_1px_0_rgba(255,255,255,0.22)] shrink-0"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Contacter</span>
                </Link>
                {profile.phone && (
                  <a
                    href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`}
                    className="btn-modern whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#e5faec] hover:bg-[#d5f5e0] border border-[#0b6b2e]/25 text-[#0b5d2a] font-extrabold text-xs sm:text-sm px-4 py-3 shrink-0"
                    title={`Appeler ${profile.phone}`}
                  >
                    <Phone className="h-4 w-4 text-[#0b6b2e] shrink-0" />
                    <span>Appeler</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setReportError(null);
                    setReportReasons([]);
                    setReportDetails("");
                    setShowReportModal(true);
                  }}
                  className="btn-modern whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#fdecef] hover:bg-[#fbd5dc] text-[#b91c3c] font-extrabold text-xs sm:text-sm px-4 py-3 shrink-0"
                  title={`Signaler le profil de ${profile.fullName}`}
                >
                  <Flag className="h-4 w-4 text-[#b91c3c] shrink-0" />
                  <span>Signaler</span>
                </button>
              </div>
            )}
          </div>
          {reportSuccess && (
            <div className="mt-4 rounded-2xl bg-emerald-50 border border-brand-200 px-4 py-2.5 text-xs font-bold text-brand-900 flex items-center justify-between gap-2">
              <span>{reportSuccess}</span>
              <button
                type="button"
                onClick={() => setReportSuccess(null)}
                className="text-brand-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Barre de crédibilité + petit bouton "Effectivité du compte" */}
      <CredibilityBar credibility={credibility} />

      {/* 4. Photos des réalisations ou logo — JUSTE APRÈS la barre */}
      {tp && (tp.portfolioImage1 || tp.portfolioImage2) && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">
            Images de ses réalisations ou logo
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {tp.portfolioImage1 && (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center p-2">
                <img
                  src={tp.portfolioImage1}
                  alt="Réalisation ou logo 1"
                  className="max-h-64 w-auto max-w-full object-contain rounded-lg"
                />
              </div>
            )}
            {tp.portfolioImage2 && (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center p-2">
                <img
                  src={tp.portfolioImage2}
                  alt="Réalisation ou logo 2"
                  className="max-h-64 w-auto max-w-full object-contain rounded-lg"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {tp && (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Briefcase className="h-4.5 w-4.5 text-brand-600" />
                Présentation &amp; Compétences
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">{tp.bio}</p>

              <div className="flex flex-wrap gap-2">
                {tp.skills
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((sk) => (
                    <span
                      key={sk}
                      className="rounded-full bg-brand-50 border border-brand-200 px-3 py-1 text-xs font-bold text-brand-800"
                    >
                      {sk}
                    </span>
                  ))}
              </div>

              {tp.achievements && (
                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Réalisations
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {tp.achievements}
                  </p>
                </div>
              )}
            </div>
          )}

          {rp && (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 className="h-4.5 w-4.5 text-brand-600" />
                {rp.companyName} ({rp.companyType})
              </h2>
              <p className="text-xs font-bold text-brand-700">Secteur : {rp.sector}</p>
              <p className="text-sm text-slate-700 leading-relaxed">{rp.description}</p>
            </div>
          )}

          {/* Open Service Requests by this user */}
          {profile.serviceRequests.length > 0 && (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">
                Besoins &amp; Offres publiés ({profile.serviceRequests.length})
              </h2>
              <div className="space-y-2.5">
                {profile.serviceRequests.map((req) => (
                  <Link
                    key={req.id}
                    href={`/offres?selected=${req.id}`}
                    className="block rounded-xl border border-slate-200 p-3.5 hover:border-brand-400 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                      <span className="text-xs font-extrabold text-brand-700 shrink-0">
                        {formatFCFA(req.budgetMin)} – {formatFCFA(req.budgetMax)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {req.category} • {req.urgency} • {req._count.proposals} devis
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Reviews */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Avis clients vérifiés ({profile.reviewsReceived.length})
            </h2>

            {profile.reviewsReceived.length === 0 ? (
              <p className="text-xs text-slate-500">Aucun avis détaillé pour le moment.</p>
            ) : (
              <div className="space-y-3">
                {profile.reviewsReceived.map((rev) => (
                  <div key={rev.id} className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img
                          src={rev.author.avatarUrl || ""}
                          alt={rev.author.fullName}
                          className="h-8 w-8 rounded-full"
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">{rev.author.fullName}</p>
                          <p className="text-[11px] text-slate-500">{rev.author.city}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= rev.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-200"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-700">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Side Info Card */}
        <div className="space-y-4">
          {tp && (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Tarifs &amp; Paiement
              </p>
              <p className="text-2xl font-extrabold text-brand-700">
                {formatFCFA(tp.hourlyRate ?? 0)}
              </p>
              <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <p className="flex items-center justify-between">
                  <span>Expérience</span>
                  <strong className="text-slate-900">{tp.experienceYears} ans</strong>
                </p>
                <p className="flex items-center justify-between">
                  <span>Missions réalisées</span>
                  <strong className="text-slate-900">{tp.completedJobs}</strong>
                </p>
                <p className="flex items-center justify-between">
                  <span>Taux de réponse</span>
                  <strong className="text-brand-700">{tp.responseRate}%</strong>
                </p>
                <p className="flex items-center justify-between">
                  <span>Rayon d&apos;intervention</span>
                  <strong className="text-slate-900">{tp.radiusKm} km</strong>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2">
                  <Wallet className="h-4 w-4 text-brand-600" /> Paiements acceptés
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {tp.paymentMethods.split(",").map((pm) => (
                    <span
                      key={pm}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                    >
                      {pm.trim()}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-emerald-950 text-white p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
              <span>Confiance Ligéyalma</span>
            </div>
            <p className="text-xs text-emerald-100/80 leading-relaxed">
              Échangez directement sur la messagerie Ligéyalma et convenez ensemble du tarif en
              FCFA avant l&apos;intervention. En cas de problème, vous pouvez bloquer l&apos;utilisateur
              depuis la discussion.
            </p>
          </div>
        </div>
      </div>

      {/* Modal Signaler ce profil */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-4 animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-[#fdecef] text-[#b91c3c] flex items-center justify-center shrink-0">
                  <Flag className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Signaler {profile.fullName}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cochez la ou les raisons du signalement :
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reportError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
                {reportError}
              </div>
            )}

            <form onSubmit={handleConfirmProfileReport} className="space-y-3.5">
              <div className="space-y-2">
                {PROFILE_REPORT_REASONS.map((reason) => {
                  const checked = reportReasons.includes(reason);
                  return (
                    <label
                      key={reason}
                      onClick={() =>
                        setReportReasons((prev) =>
                          prev.includes(reason)
                            ? prev.filter((r) => r !== reason)
                            : [...prev, reason]
                        )
                      }
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition select-none text-xs font-bold ${
                        checked
                          ? "bg-rose-50 border-rose-400 text-rose-900"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {}}
                        className="sr-only"
                      />
                      <span
                        className={`h-4.5 w-4.5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                          checked
                            ? "bg-rose-600 border-rose-600 text-white"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span>{reason}</span>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Précision <span className="font-normal text-slate-400">(facultatif)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Expliquez brièvement le problème pour aider l'administrateur..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="btn-modern rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={reporting || reportReasons.length === 0}
                  className="btn-modern inline-flex items-center gap-1.5 rounded-xl bg-[#b91c3c] hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold text-xs px-4 py-2.5 shadow-sm"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>{reporting ? "Envoi..." : "Envoyer le signalement"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
