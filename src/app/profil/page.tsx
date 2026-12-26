"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Save,
  LocateFixed,
  CheckCircle2,
  UserCircle,
  Briefcase,
  Send,
  PlusCircle,
  Clock,
  Lock,
  Camera,
  ImagePlus,
  Trash2,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  CheckCheck,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { JOB_CATEGORIES, SENEGAL_LOCATIONS, formatFCFA } from "@/lib/senegal";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";
import { CredibilityBar } from "@/components/CredibilityBar";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { computeProfileCredibility, isFreeQuotaExhausted } from "@/lib/credibility";

interface ProfileRequestItem {
  id: string;
  title: string;
  category: string;
  city: string;
  neighborhood: string;
  budgetMin: number;
  budgetMax: number;
  urgency: string;
  status: string;
  _count: { proposals: number };
}

interface ProfileProposalItem {
  id: string;
  proposedPrice: number;
  deliveryDelay: string;
  status: string;
  request: {
    id: string;
    title: string;
    category: string;
    city: string;
    neighborhood: string;
    status: string;
  };
}

export default function ProfilPage() {
  const { user, isAuthenticated, loading: authLoading, quota, refreshUser } = useAuth();
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const photo1InputRef = useRef<HTMLInputElement | null>(null);
  const photo2InputRef = useRef<HTMLInputElement | null>(null);
  const initializedUserIdRef = useRef<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [locationId, setLocationId] = useState("");
  const [lat, setLat] = useState(14.6752);
  const [lng, setLng] = useState(-17.4412);
  const [isOnline, setIsOnline] = useState(true);

  // Talent Profile fields
  const [jobTitle, setJobTitle] = useState("");
  const [category, setCategory] = useState("Bâtiment, Construction & BTP");
  const [skills, setSkills] = useState("");
  const [bio, setBio] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const [achievements, setAchievements] = useState("");
  const [portfolioImage1, setPortfolioImage1] = useState<string | null>(null);
  const [portfolioImage2, setPortfolioImage2] = useState<string | null>(null);
  const [hourlyRate, setHourlyRate] = useState("0");
  const [radiusKm, setRadiusKm] = useState("15");
  const [availability, setAvailability] = useState("Disponible maintenant");

  // Profile mini-lists
  const [myRequests, setMyRequests] = useState<ProfileRequestItem[]>([]);
  const [myProposals, setMyProposals] = useState<ProfileProposalItem[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(null);
  const [togglingStatusId, setTogglingStatusId] = useState<string | null>(null);
  const [browserOnline, setBrowserOnline] = useState(true);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);

  // Change password state (Logic #6)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setBrowserOnline(navigator.onLine);
    const goOnline = () => setBrowserOnline(true);
    const goOffline = () => setBrowserOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      initializedUserIdRef.current = null;
      setLoadingActivity(false);
      return;
    }

    // Hydrate form only on first load or when switching accounts so toggling Disponible
    // or auto-saving a photo NEVER erases unsaved text edits!
    if (initializedUserIdRef.current !== user.id) {
      initializedUserIdRef.current = user.id;
      setFullName(user.fullName);
      setPhone(user.phone || "");
      setAvatarUrl(user.avatarUrl || "");
      setLat(user.lat);
      setLng(user.lng);
      setIsOnline(user.isOnline);
      const matchedLoc = SENEGAL_LOCATIONS.find(
        (l) => l.city === user.city && l.neighborhood === user.neighborhood
      );
      setLocationId(matchedLoc ? matchedLoc.id : "");

      if (user.talentProfile) {
        setJobTitle(user.talentProfile.title);
        setCategory(user.talentProfile.category);
        setSkills(user.talentProfile.skills);
        setBio(user.talentProfile.bio);
        setExperienceYears(String(user.talentProfile.experienceYears ?? 0));
        setAchievements(user.talentProfile.achievements || "");
        setPortfolioImage1(user.talentProfile.portfolioImage1 || null);
        setPortfolioImage2(user.talentProfile.portfolioImage2 || null);
        setHourlyRate(String(user.talentProfile.hourlyRate ?? 0));
        setRadiusKm(String(user.talentProfile.radiusKm));
        setAvailability(user.talentProfile.availability);
      } else {
        setPortfolioImage1(null);
        setPortfolioImage2(null);
      }

      fetch("/api/profile", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          setMyRequests(data.myRequests || []);
          setMyProposals(data.myProposals || []);
          if (data.portfolioImage1 !== undefined) {
            setPortfolioImage1(data.portfolioImage1 || null);
          }
          if (data.portfolioImage2 !== undefined) {
            setPortfolioImage2(data.portfolioImage2 || null);
          }
        })
        .catch(() => {})
        .finally(() => setLoadingActivity(false));
    } else {
      // Keep live status in sync without clobbering user's local edits
      setIsOnline(user.isOnline);
    }
  }, [user]);

  const quotaExhausted = useMemo(() => isFreeQuotaExhausted(quota), [quota]);

  // Live Profile Credibility Progress Bar (0% -> 100%, capped at 90% if free quota exhausted)
  const credibility = useMemo(
    () =>
      computeProfileCredibility({
        role: user?.role,
        avatarUrl,
        phone,
        fullName,
        jobTitle,
        skills,
        bio,
        experienceYears: Number(experienceYears) || 0,
        achievements,
        portfolioImage1,
        portfolioImage2,
        companyName: user?.recruiterProfile?.companyName,
        sector: user?.recruiterProfile?.sector,
        companyDescription: user?.recruiterProfile?.description,
        quotaExhausted,
      }),
    [
      user?.role,
      user?.recruiterProfile?.companyName,
      user?.recruiterProfile?.sector,
      user?.recruiterProfile?.description,
      avatarUrl,
      phone,
      fullName,
      jobTitle,
      skills,
      bio,
      experienceYears,
      achievements,
      portfolioImage1,
      portfolioImage2,
      quotaExhausted,
    ]
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImgError(null);
    setSavedMsg(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageToDataUrl(file, 256, 256, 0.75);
      setAvatarUrl(compressed);
      // Instant auto-save to Supabase PostgreSQL so photo NEVER disappears on reload/reconnection
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: compressed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setImgError(data.error || "Impossible d'enregistrer la photo de profil.");
        setAvatarUrl(user?.avatarUrl || "");
        return;
      }
      await refreshUser();
      setSavedMsg("Photo de profil enregistrée définitivement dans votre compte !");
    } catch (err) {
      setImgError(err instanceof Error ? err.message : "Erreur image");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePortfolioUpload = async (
    slot: 1 | 2,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImgError(null);
    setSavedMsg(null);
    setUploadingPhoto(true);
    const prevValue = slot === 1 ? portfolioImage1 : portfolioImage2;
    try {
      const compressed = await compressImageToDataUrl(file, 720, 540, 0.72);
      if (slot === 1) setPortfolioImage1(compressed);
      else setPortfolioImage2(compressed);

      // Instant auto-save to Supabase PostgreSQL so portfolio photo NEVER disappears!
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
        setImgError(data.error || `Impossible d'enregistrer la photo n°${slot}.`);
        if (slot === 1) setPortfolioImage1(prevValue);
        else setPortfolioImage2(prevValue);
        return;
      }
      await refreshUser();
      setSavedMsg(
        `Photo réalisation / logo n°${slot} enregistrée définitivement dans votre compte !`
      );
    } catch (err) {
      setImgError(err instanceof Error ? err.message : "Erreur image");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePortfolio = async (slot: 1 | 2) => {
    setImgError(null);
    setSavedMsg(null);
    setUploadingPhoto(true);
    const prevValue = slot === 1 ? portfolioImage1 : portfolioImage2;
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
        if (slot === 1) setPortfolioImage1(prevValue);
        else setPortfolioImage2(prevValue);
        setImgError(`Impossible de supprimer la photo n°${slot}.`);
        return;
      }
      await refreshUser();
      setSavedMsg(`Photo réalisation / logo n°${slot} supprimée.`);
    } catch {
      if (slot === 1) setPortfolioImage1(prevValue);
      else setPortfolioImage2(prevValue);
      setImgError("Erreur réseau lors de la suppression de la photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeleteMyRequest = async (reqItem: ProfileRequestItem) => {
    if (!confirm(`Supprimer définitivement « ${reqItem.title} » ?`)) return;
    setDeletingRequestId(reqItem.id);
    setImgError(null);
    setSavedMsg(null);
    try {
      const res = await fetch(`/api/requests/${reqItem.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setImgError(data.error || "Impossible de supprimer cette publication.");
        return;
      }
      setMyRequests((prev) => prev.filter((r) => r.id !== reqItem.id));
      setSavedMsg("Publication supprimée avec succès.");
      await refreshUser();
    } catch {
      setImgError("Erreur réseau lors de la suppression.");
    } finally {
      setDeletingRequestId(null);
    }
  };

  const handleLocChange = (id: string) => {
    setLocationId(id);
    const loc = SENEGAL_LOCATIONS.find((l) => l.id === id);
    if (loc) {
      setLat(loc.lat);
      setLng(loc.lng);
    }
  };

  const detectGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(Math.round(pos.coords.latitude * 10000) / 10000);
      setLng(Math.round(pos.coords.longitude * 10000) / 10000);
      setSavedMsg("Coordonnées GPS détectées ! Pensez à enregistrer.");
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setImgError(null);
    const loc = locationId ? SENEGAL_LOCATIONS.find((l) => l.id === locationId) : undefined;
    const canBeTalent = user?.role !== "RECRUITER";
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        phone,
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(loc ? { city: loc.city, neighborhood: loc.neighborhood } : {}),
        lat,
        lng,
        isOnline,
        talentProfile:
          canBeTalent
            ? {
                title: jobTitle.trim() || "Prestataire",
                category: category || "Bâtiment, Construction & BTP",
                skills,
                bio,
                achievements: achievements.trim(),
                ...(!loadingActivity ? { portfolioImage1, portfolioImage2 } : {}),
                experienceYears: Math.max(0, Number(experienceYears) || 0),
                hourlyRate: hourlyRate.trim() === "" ? 0 : Math.max(0, Number(hourlyRate) || 0),
                radiusKm: Number(radiusKm) || 15,
                availability: availability || "Disponible maintenant",
              }
            : undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setImgError(data.error || "Erreur lors de l'enregistrement.");
      return;
    }
    await refreshUser();
    setSavedMsg("Profil, photos et réalisations enregistrés avec succès !");
  };

  if (authLoading || (isAuthenticated && !user)) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="h-24 rounded-3xl bg-white/80 animate-pulse" />
        <div className="h-44 rounded-3xl bg-white/80 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 shadow-card max-w-lg mx-auto mt-10">
        <UserCircle className="h-12 w-12 text-brand-600 mx-auto" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">Mon Profil Ligéyalma</h1>
        <p className="mt-2 text-sm text-slate-600">
          Connectez-vous pour gérer votre statut Disponible, vos photos, vos réalisations et votre
          crédibilité.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/connexion"
            className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-5 py-2.5 shadow-sm"
          >
            Se connecter
          </Link>
          <Link
            href="/inscription"
            className="rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm px-5 py-2.5"
          >
            Créer un compte
          </Link>
        </div>
      </div>
    );
  }

  const isRecruiterCapable = user.role === "RECRUITER" || user.role === "BOTH";
  const isTalentCapable = user.role === "TALENT" || user.role === "BOTH";
  const roleLabel =
    user.role === "BOTH"
      ? "Talent & Recruteur (Les deux)"
      : user.role === "TALENT"
      ? "Talent uniquement"
      : "Recruteur uniquement";

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* 1. Grand Bouton Disponible (Vert) / Indisponible (Rouge) EN PREMIÈRE POSITION */}
      <AvailabilityToggle
        isAvailable={isOnline}
        onStatusChanged={async (nextAvailable, newLat, newLng) => {
          setIsOnline(nextAvailable);
          if (typeof newLat === "number" && typeof newLng === "number") {
            setLat(newLat);
            setLng(newLng);
            setSavedMsg(
              `Statut passé à DISPONIBLE avec votre localisation GPS (${newLat}, ${newLng}) !`
            );
          } else {
            setSavedMsg("Statut passé à INDISPONIBLE.");
          }
          await refreshUser();
        }}
      />

      {uploadingPhoto && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-bold text-amber-800 flex items-center gap-2">
          <span>Enregistrement de la photo dans votre compte en cours...</span>
        </div>
      )}

      {savedMsg && (
        <div className="rounded-xl bg-emerald-50 border border-brand-200 px-4 py-3 text-sm font-bold text-brand-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-brand-600" />
          <span>{savedMsg}</span>
        </div>
      )}

      {imgError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-bold text-rose-700">
          {imgError}
        </div>
      )}

      {/* 2. Premium Pro Profile Identity Card + Upload Profile Photo */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
        {/* Top Cover Accent Bar with Live Status Badge */}
        <div className="relative h-14 sm:h-16 bg-gradient-to-r from-[#062514] via-[#0e642d] to-[#16a34a] px-4 flex items-center justify-end">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold shadow-xs ${
              isOnline
                ? "bg-white/95 text-brand-800"
                : "bg-rose-600 text-white"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isOnline ? "bg-brand-500 animate-pulse" : "bg-white"
              }`}
            />
            {isOnline ? "Disponible" : "Indisponible"}
          </span>
        </div>

        {/* Profile Content */}
        <div className="px-4 sm:px-6 pb-5">
          <div className="flex flex-col items-center text-center sm:flex-row sm:items-end sm:text-left gap-3 sm:gap-4 -mt-10 sm:-mt-11">
            <div className="relative shrink-0">
              <img
                src={avatarUrl || user.avatarUrl || ""}
                alt={user.fullName}
                className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover bg-white ring-4 ring-white shadow-md"
              />
              <span
                title={browserOnline ? "En ligne maintenant" : "Connexion fermée (hors ligne)"}
                className={`absolute bottom-1 left-1 h-4 w-4 rounded-full ring-2 ring-white ${
                  browserOnline ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-brand-600 hover:bg-brand-700 text-white flex items-center justify-center shadow-md border-2 border-white transition"
                title="Changer ma photo de profil"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <div className="flex-1 min-w-0 sm:pb-1">
              <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
                {user.fullName}
              </h1>

              <div className="mt-1.5 flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                {credibility.isCertifiedCredible && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs">
                    <ShieldCheck className="h-3 w-3" />
                    Certifié Crédible
                  </span>
                )}
                <span className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                  {roleLabel}
                </span>
                {user.isAdmin ? (
                  <span className="rounded-full bg-slate-900 text-emerald-300 px-2.5 py-0.5 text-[11px] font-bold">
                    Admin
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-[11px] font-bold">
                    {user.plan === "FREE"
                      ? "Plan Gratuit"
                      : user.plan === "PASS_2000_5M"
                      ? "Pass 5 mois (2 000 F)"
                      : user.plan}
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs text-slate-500 flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <span className="font-semibold text-slate-700">{user.phone || user.email}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-brand-600" />
                  {user.city}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0">
              <Link
                href="/offres"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-extrabold px-3.5 py-2 transition whitespace-nowrap"
              >
                <Briefcase className="h-3.5 w-3.5 text-amber-600" />
                <span>Offres &amp; Besoins</span>
              </Link>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs font-bold px-3.5 py-2 transition whitespace-nowrap"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Changer ma photo</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Barre de progression + petit bouton "Effectivité du compte" */}
      <CredibilityBar credibility={credibility} />

      {credibility.score < 100 && !credibility.requiresSubscription && (
        <div className="flex justify-end">
          <a
            href="#profil-edit-form"
            className="btn-modern btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
          >
            <UserCircle className="h-4 w-4" />
            <span>Compléter mon profil ({credibility.score}% → 100%)</span>
          </a>
        </div>
      )}

      {/* 4. Photos des réalisations ou logo — JUSTE APRÈS la barre (2 colonnes propres même sur mobile) */}
      {isTalentCapable && (
        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/80 shadow-card space-y-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <ImagePlus className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-brand-600 shrink-0" />
              <span>Images de vos réalisations ou logo</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Ajoutez jusqu&apos;à 2 photos (sauvegardées automatiquement).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {[
              {
                slot: 1 as const,
                label: "Photo 1",
                fullLabel: "Photo 1 — Réalisation ou Logo",
                src: portfolioImage1,
                inputRef: photo1InputRef,
                onRemove: () => handleRemovePortfolio(1),
              },
              {
                slot: 2 as const,
                label: "Photo 2",
                fullLabel: "Photo 2 — Réalisation ou Logo",
                src: portfolioImage2,
                inputRef: photo2InputRef,
                onRemove: () => handleRemovePortfolio(2),
              },
            ].map((box) => (
              <div
                key={box.slot}
                className="rounded-xl sm:rounded-2xl border border-dashed border-slate-300 hover:border-brand-400 bg-slate-50/70 p-2 sm:p-3 transition flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] sm:text-xs font-bold text-slate-700 truncate">
                    <span className="sm:hidden">{box.label}</span>
                    <span className="hidden sm:inline">{box.fullLabel}</span>
                  </span>
                  {box.src && (
                    <button
                      type="button"
                      onClick={box.onRemove}
                      className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-rose-600 hover:underline shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span className="hidden sm:inline">Retirer</span>
                    </button>
                  )}
                </div>

                {box.src ? (
                  <div className="relative h-32 sm:h-44 w-full rounded-lg sm:rounded-xl overflow-hidden bg-white border border-slate-200">
                    <img
                      src={box.src}
                      alt={box.fullLabel}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => box.inputRef.current?.click()}
                    className="h-32 sm:h-44 w-full rounded-lg sm:rounded-xl bg-white border border-slate-200 hover:bg-brand-50/40 flex flex-col items-center justify-center gap-1.5 text-slate-500 p-2 transition"
                  >
                    <ImagePlus className="h-6 w-6 sm:h-8 sm:w-8 text-brand-600" />
                    <span className="text-[11px] sm:text-xs font-bold text-slate-700 text-center leading-tight">
                      Ajouter une photo
                    </span>
                    <span className="text-[10px] text-slate-400">JPG, PNG, WebP</span>
                  </button>
                )}

                <input
                  ref={box.inputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePortfolioUpload(box.slot, e)}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => box.inputRef.current?.click()}
                  className="w-full rounded-lg sm:rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-800 text-[11px] sm:text-xs font-bold py-1.5 sm:py-2 transition"
                >
                  {box.src ? "Remplacer" : "Choisir"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compact Lists in Profile */}
      <div
        className={`grid grid-cols-1 ${
          isTalentCapable ? "lg:grid-cols-2" : ""
        } gap-4`}
      >
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-brand-600" />
              <span>Mes offres &amp; besoins ({myRequests.length})</span>
            </h2>
            <Link
              href="/offres?publier=1"
              className="inline-flex items-center gap-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-bold px-2.5 py-1.5"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Publier</span>
            </Link>
          </div>

          {loadingActivity ? (
            <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
          ) : myRequests.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              Vous n&apos;avez pas encore publié de besoin ou d&apos;offre.
            </p>
          ) : (
            <div className="space-y-2">
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/80 hover:border-brand-300 p-3 transition space-y-2"
                >
                  <Link href={`/offres?selected=${req.id}`} className="block">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                        {req.title}
                      </p>
                      <span className="rounded-full bg-emerald-50 text-brand-700 px-2 py-0.5 text-[10px] font-bold shrink-0">
                        {req._count.proposals} devis
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {req.city} • {req.urgency}
                      </span>
                      <strong className="text-brand-700">
                        {formatFCFA(req.budgetMin)} – {formatFCFA(req.budgetMax)}
                      </strong>
                    </div>
                  </Link>
                  <div className="flex flex-wrap justify-end gap-1.5 pt-1 border-t border-slate-200/60">
                    <button
                      type="button"
                      disabled={togglingStatusId === req.id}
                      onClick={async () => {
                        setTogglingStatusId(req.id);
                        const nextStatus = req.status === "CLOSED" ? "OPEN" : "CLOSED";
                        try {
                          const res = await fetch(`/api/requests/${req.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ status: nextStatus }),
                          });
                          if (res.ok) {
                            setMyRequests((prev) =>
                              prev.map((r) => (r.id === req.id ? { ...r, status: nextStatus } : r))
                            );
                            setSavedMsg(
                              nextStatus === "CLOSED"
                                ? "Publication marquée comme Terminée / Pourvue."
                                : "Publication réouverte !"
                            );
                          }
                        } finally {
                          setTogglingStatusId(null);
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border text-[11px] font-bold px-2.5 py-1 transition ${
                        req.status === "CLOSED"
                          ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-brand-800"
                          : "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900"
                      }`}
                    >
                      {req.status === "CLOSED" ? (
                        <>
                          <RotateCcw className="h-3 w-3" />
                          <span>Réouvrir</span>
                        </>
                      ) : (
                        <>
                          <CheckCheck className="h-3 w-3" />
                          <span>Terminé</span>
                        </>
                      )}
                    </button>
                    <Link
                      href={`/offres?edit=${req.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-[11px] font-bold px-2.5 py-1 transition"
                    >
                      <span>Modifier</span>
                    </Link>
                    <button
                      type="button"
                      disabled={deletingRequestId === req.id}
                      onClick={() => handleDeleteMyRequest(req)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold px-2.5 py-1 transition"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{deletingRequestId === req.id ? "Suppression..." : "Supprimer"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {isTalentCapable && (
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Send className="h-4 w-4 text-brand-600" />
                <span>Mes devis &amp; offres visées ({myProposals.length})</span>
              </h2>
              <Link
                href="/offres"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-2.5 py-1.5"
              >
                <span>Trouver des missions →</span>
              </Link>
            </div>

            {loadingActivity ? (
              <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
            ) : myProposals.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Vous n&apos;avez pas encore envoyé de devis. Parcourez les offres pour gagner des
                missions !
              </p>
            ) : (
              <div className="space-y-2">
                {myProposals.map((p) => (
                  <Link
                    key={p.id}
                    href={`/offres?selected=${p.request.id}`}
                    className="block rounded-xl border border-slate-100 bg-slate-50/80 hover:border-brand-300 p-3 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                        {p.request.title}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                          p.status === "ACCEPTED"
                            ? "bg-emerald-100 text-brand-800"
                            : p.status === "REJECTED"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {p.status === "ACCEPTED"
                          ? "Accepté"
                          : p.status === "REJECTED"
                          ? "Refusé"
                          : "En attente"}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {p.deliveryDelay} • {p.request.city}
                      </span>
                      <strong className="text-brand-700">{formatFCFA(p.proposedPrice)}</strong>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Form */}
      <form id="profil-edit-form" onSubmit={handleSave} className="space-y-5">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <MapPin className="h-4.5 w-4.5 text-brand-600" />
            Informations &amp; Position sur la carte Sénégal
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nom complet</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Téléphone (Wave / WhatsApp)
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+221 77 ..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Ville / Quartier</label>
              <select
                value={locationId}
                onChange={(e) => handleLocChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                {!locationId && (
                  <option value="">
                    {user.city}, {user.neighborhood} (actuel)
                  </option>
                )}
                {SENEGAL_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={detectGPS}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-800 font-bold text-xs py-2.5 px-3"
              >
                <LocateFixed className="h-4 w-4" />
                <span>
                  Actualiser via mon GPS ({lat}, {lng})
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Talent Showcase + Experience + Réalisations */}
        {isTalentCapable ? (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
              <h2 className="text-base font-extrabold text-slate-900">
                Ma vitrine métier, expérience &amp; réalisations
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Métier / Titre
                  </label>
                  <input
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Ex: Plombier, Électricien, Développeur Web..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Domaine</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    {JOB_CATEGORIES.filter((c) => c !== "Tous les domaines").map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nombre d&apos;années d&apos;expérience *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    placeholder="Ex: 5"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Votre tarif (FCFA — laissez 0 ou vide si à négocier)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Compétences (séparées par des virgules)
                  </label>
                  <input
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Plomberie, Fuite d'eau, Chauffe-eau..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mon rayon d&apos;intervention (km)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={700}
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Présentation / Bio
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Présentez votre savoir-faire, votre ponctualité et vos zones d'intervention..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Écrivez vos réalisations
                  </label>
                  <textarea
                    rows={3}
                    value={achievements}
                    onChange={(e) => setAchievements(e.target.value)}
                    placeholder="Ex: Installation complète de 12 climatiseurs aux Almadies, rénovation plomberie villa R+2 à Mermoz, création de 5 boutiques e-commerce..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
        ) : (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <p>
              Votre compte est en mode <strong>Recruteur uniquement</strong> : la vitrine métier
              pour vendre des services est réservée aux comptes <strong>Talent</strong> ou{" "}
              <strong>Talent &amp; Recruteur (Les deux)</strong>.
            </p>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-modern btn-primary inline-flex items-center gap-2 rounded-2xl font-extrabold text-sm px-6 py-3.5"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Enregistrement..." : "Enregistrer mon profil"}</span>
          </button>
        </div>
      </form>

      {/* Sécurité & Changement de mot de passe depuis Mon Profil (Logic #6) */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setPwdFeedback(null);
          setChangingPwd(true);
          try {
            const res = await fetch("/api/auth/change-password", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                currentPassword,
                newPassword,
                confirmPassword,
              }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              setPwdFeedback({
                type: "err",
                text: data.error || "Impossible de modifier le mot de passe.",
              });
              return;
            }
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setPwdFeedback({
              type: "ok",
              text: data.message || "Mot de passe modifié avec succès !",
            });
          } catch {
            setPwdFeedback({ type: "err", text: "Erreur réseau. Veuillez réessayer." });
          } finally {
            setChangingPwd(false);
          }
        }}
        className="rounded-3xl bg-white p-5 border border-emerald-900/10 shadow-card space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-emerald-50 border border-brand-200 text-brand-600 flex items-center justify-center shrink-0">
            <KeyRound className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Sécurité &amp; Mot de passe
            </h2>
            <p className="text-xs text-slate-500">
              Modifiez votre mot de passe à tout moment directement depuis votre profil.
            </p>
          </div>
        </div>

        {pwdFeedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border ${
              pwdFeedback.type === "ok"
                ? "bg-emerald-50 border-brand-200 text-brand-900"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            {pwdFeedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Mot de passe actuel *
            </label>
            <div className="relative">
              <input
                type={showCurrentPwd ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 pl-3.5 pr-9 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPwd((v) => !v)}
                aria-label={showCurrentPwd ? "Masquer" : "Voir"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showCurrentPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nouveau mot de passe *
            </label>
            <div className="relative">
              <input
                type={showNewPwd ? "text" : "password"}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 caractères"
                className="w-full rounded-xl border border-slate-200 pl-3.5 pr-9 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((v) => !v)}
                aria-label={showNewPwd ? "Masquer" : "Voir"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Confirmer le nouveau *
            </label>
            <div className="relative">
              <input
                type={showConfirmPwd ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Répéter le mot de passe"
                className="w-full rounded-xl border border-slate-200 pl-3.5 pr-9 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPwd((v) => !v)}
                aria-label={showConfirmPwd ? "Masquer" : "Voir"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={changingPwd}
            className="btn-modern inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 shadow-sm"
          >
            <KeyRound className="h-4 w-4" />
            <span>{changingPwd ? "Mise à jour..." : "Modifier mon mot de passe"}</span>
          </button>
        </div>
      </form>

      {/* Suppression de compte (exigence Google Play & CDP Sénégal — masquée pour Admin) */}
      {!user.isAdmin && (
        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-rose-200/80 shadow-card flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Confidentialité &amp; Suppression de compte
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Vous pouvez supprimer définitivement votre compte et toutes vos données à tout moment.
            </p>
          </div>
          <Link
            href="/suppression-compte"
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs px-4 py-2 transition shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Supprimer mon compte</span>
          </Link>
        </div>
      )}
    </div>
  );
}
