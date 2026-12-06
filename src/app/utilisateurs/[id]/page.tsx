"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  MapPin,
  Star,
  CheckCircle2,
  Send,
  Phone,
  Heart,
  Briefcase,
  Building2,
  Wallet,
  Clock,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { formatFCFA } from "@/lib/senegal";
import { useAuth } from "@/components/AuthContext";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";
import { CredibilityBar } from "@/components/CredibilityBar";
import { computeProfileCredibility } from "@/lib/credibility";

interface ProfileData {
  id: string;
  fullName: string;
  phone: string | null;
  hasPhone?: boolean;
  avatarUrl: string | null;
  city: string;
  neighborhood: string;
  isOnline: boolean;
  isVerified: boolean;
  plan: string;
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
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const res = await fetch(`/api/users/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProfile(data.user);
      setIsFavorite(Boolean(data.isFavorite));
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleFav = async () => {
    if (!user) {
      alert("Connectez-vous pour enregistrer en favori.");
      return;
    }
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetId: id }),
    });
    if (res.ok) {
      const data = await res.json();
      setIsFavorite(data.isFavorite);
      refreshUser();
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg(null);
    const res = await fetch(`/api/users/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, comment }),
    });
    const data = await res.json();
    if (!res.ok) {
      setReviewMsg(data.error || "Erreur avis");
      return;
    }
    setComment("");
    setReviewMsg("Merci ! Votre avis vérifié a été publié.");
    await load();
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
          {profile.isOnline && (
            <Link
              href={`/messages?peerId=${profile.id}`}
              className="rounded-xl bg-white text-brand-800 hover:bg-emerald-50 font-extrabold text-xs px-4 py-2 shrink-0"
            >
              Contacter maintenant
            </Link>
          )}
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
                {profile.isOnline && (
                  <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-brand-500 ring-2 ring-white" />
                )}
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

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
              <Link
                href={`/messages?peerId=${profile.id}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm px-4 py-2.5 shadow-glow transition"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Contacter</span>
              </Link>
              {profile.phone && (
                <>
                  <a
                    href={`https://wa.me/${profile.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Bonjour ${profile.fullName}, je vous contacte via Ligéyalma Sénégal.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-xs sm:text-sm px-4 py-2.5 shadow-sm"
                  >
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={`tel:${profile.phone}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs sm:text-sm px-3.5 py-2.5"
                  >
                    <Phone className="h-3.5 w-3.5 text-brand-600" />
                    <span className="truncate">{profile.phone}</span>
                  </a>
                </>
              )}
              <button
                onClick={toggleFav}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition ${
                  isFavorite
                    ? "bg-rose-50 border-rose-200 text-rose-600"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
                title="Ajouter aux favoris"
              >
                <Heart className={`h-4 w-4 ${isFavorite ? "fill-rose-500" : ""}`} />
                <span className="sm:hidden">{isFavorite ? "Favori" : "Enregistrer"}</span>
              </button>
            </div>
          </div>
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
              <div className="h-56 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={tp.portfolioImage1}
                  alt="Réalisation ou logo 1"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            {tp.portfolioImage2 && (
              <div className="h-56 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={tp.portfolioImage2}
                  alt="Réalisation ou logo 2"
                  className="h-full w-full object-cover"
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

            {user && user.id !== profile.id && (
              <form onSubmit={submitReview} className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Laisser un avis</h3>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      key={n}
                      onClick={() => setRating(n)}
                      className="p-1"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  required
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Partagez votre expérience avec ce prestataire/client..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                {reviewMsg && <p className="text-xs font-bold text-brand-700">{reviewMsg}</p>}
                <button
                  type="submit"
                  className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2"
                >
                  Publier mon avis
                </button>
              </form>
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
              Échangez sur la messagerie Ligéyalma, validez le devis en FCFA avant l&apos;intervention
              et notez la prestation une fois terminée.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
