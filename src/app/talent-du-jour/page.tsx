"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  PlusCircle,
  Archive,
  Heart,
  Share2,
  MessageCircle,
  PhoneCall,
  UserCircle,
  ExternalLink,
  Globe,
  CheckCircle2,
  Trash2,
  Pencil,
  RotateCcw,
  ImagePlus,
  X,
  Briefcase,
  Sparkles,
  Loader2,
  Users,
} from "lucide-react";
import { TRADE_DOMAINS } from "@/lib/trades";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { useAuth } from "@/components/AuthContext";

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const APP_HOME_SHARE_URL = "https://ligeyalma.netlify.app/";
const ALL_TRADES = TRADE_DOMAINS.flatMap((d) => d.trades);

interface LikerInfo {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  city: string;
}

interface LinkedProfileInfo {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  city: string;
  neighborhood: string;
  isConnected: boolean;
  isVerified: boolean;
  talentProfile?: { title: string; ratingAvg: number } | null;
}

interface TalentOfDayItem {
  id: string;
  firstName: string;
  lastName: string;
  trade: string;
  experience: string;
  photoUrl: string | null;
  contactPhone: string;
  linkedUserId: string | null;
  linkedUser: LinkedProfileInfo | null;
  tiktokUrl: string;
  youtubeUrl: string;
  facebookUrl: string;
  websiteUrl: string;
  status: string;
  publishedAt: string;
  archivedAt: string | null;
  createdAt: string;
  likesCount: number;
  likedByMe: boolean;
  likedBy: LikerInfo[];
}

interface MemberOption {
  id: string;
  fullName: string;
  phone: string;
  city: string;
  trade: string;
}

function formatDateFr(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export default function TalentOfTheDayPage() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTalent, setActiveTalent] = useState<TalentOfDayItem | null>(null);
  const [archivedList, setArchivedList] = useState<TalentOfDayItem[]>([]);
  const [memberOptions, setMemberOptions] = useState<MemberOption[]>([]);

  const [showArchive, setShowArchive] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [likersModalItem, setLikersModalItem] = useState<TalentOfDayItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Admin Form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [trade, setTrade] = useState("");
  const [experience, setExperience] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [linkedUserId, setLinkedUserId] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [tiktokUrl, setTiktokUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/talent-of-day", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setIsAdmin(Boolean(data.isAdmin));
      setActiveTalent(data.active || null);
      setArchivedList(Array.isArray(data.archived) ? data.archived : []);
      setMemberOptions(Array.isArray(data.memberOptions) ? data.memberOptions : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setFirstName("");
    setLastName("");
    setTrade("");
    setExperience("");
    setContactPhone("");
    setLinkedUserId("");
    setPhotoUrl(null);
    setPhotoError(null);
    setTiktokUrl("");
    setYoutubeUrl("");
    setFacebookUrl("");
    setWebsiteUrl("");
  };

  const openCreateForm = () => {
    resetForm();
    setShowArchive(false);
    setShowForm(true);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openEditForm = (item: TalentOfDayItem) => {
    setEditingId(item.id);
    setFirstName(item.firstName);
    setLastName(item.lastName);
    setTrade(item.trade);
    setExperience(item.experience);
    setContactPhone(item.contactPhone);
    setLinkedUserId(item.linkedUserId || "");
    setPhotoUrl(item.photoUrl || null);
    setPhotoError(null);
    setTiktokUrl(item.tiktokUrl || "");
    setYoutubeUrl(item.youtubeUrl || "");
    setFacebookUrl(item.facebookUrl || "");
    setWebsiteUrl(item.websiteUrl || "");
    setShowForm(true);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectLinkedMember = (memberId: string) => {
    setLinkedUserId(memberId);
    const chosen = memberOptions.find((m) => m.id === memberId);
    if (!chosen) return;
    const parts = chosen.fullName.trim().split(/\s+/);
    if (!firstName.trim() && parts[0]) {
      setFirstName(parts[0]);
    }
    if (!lastName.trim() && parts.length > 1) {
      setLastName(parts.slice(1).join(" "));
    }
    if (!trade.trim() && chosen.trade) {
      setTrade(chosen.trade);
    }
    if (!contactPhone.trim() && chosen.phone) {
      setContactPhone(chosen.phone);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError(null);

    if (!file.type.startsWith("image/")) {
      setPhotoError("Veuillez choisir une image (JPG, PNG ou WebP).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setPhotoError("L'image dépasse 1,5 Mo. Choisissez une photo plus légère.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const compressed = await compressImageToDataUrl(file, 1200, 1200, 0.78);
      setPhotoUrl(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Erreur traitement de la photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const payload = {
        firstName,
        lastName,
        trade,
        experience,
        photoUrl,
        contactPhone,
        linkedUserId: linkedUserId || null,
        tiktokUrl,
        youtubeUrl,
        facebookUrl,
        websiteUrl,
      };

      const res = await fetch(
        editingId ? `/api/talent-of-day/${editingId}` : "/api/talent-of-day",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Erreur lors de l'enregistrement." });
        return;
      }

      setFeedback({
        type: "ok",
        text: editingId
          ? "Talent du Jour mis à jour avec succès !"
          : "Nouveau Talent du Jour publié ! L'ancien a été rangé dans les Archives.",
      });
      setShowForm(false);
      resetForm();
      await loadData();
    } catch {
      setFeedback({ type: "err", text: "Erreur réseau. Veuillez réessayer." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRepublish = async (item: TalentOfDayItem) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/talent-of-day/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "republish" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Impossible de republier." });
        return;
      }
      setShowArchive(false);
      setFeedback({
        type: "ok",
        text: `${item.firstName} ${item.lastName} est de nouveau le Talent du Jour actif !`,
      });
      await loadData();
    } catch {
      setFeedback({ type: "err", text: "Erreur réseau." });
    } finally {
      setBusyId(null);
    }
  };

  const handleArchiveActive = async (item: TalentOfDayItem) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/talent-of-day/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      if (!res.ok) return;
      setFeedback({
        type: "ok",
        text: `${item.firstName} ${item.lastName} a été rangé dans les Archives.`,
      });
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: TalentOfDayItem) => {
    if (
      !window.confirm(
        `Supprimer définitivement le Talent du Jour « ${item.firstName} ${item.lastName} » ?`
      )
    ) {
      return;
    }
    setBusyId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/talent-of-day/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setFeedback({ type: "err", text: d.error || "Erreur lors de la suppression." });
        return;
      }
      setFeedback({ type: "ok", text: "Publication supprimée définitivement." });
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLike = async (item: TalentOfDayItem) => {
    if (!user) return;
    const prevLiked = item.likedByMe;
    const prevCount = item.likesCount;
    const prevList = item.likedBy;

    const nextLiked = !prevLiked;
    const optimisticList = nextLiked
      ? [
          {
            id: user.id,
            fullName: user.fullName,
            avatarUrl: user.avatarUrl || null,
            city: user.city,
          },
          ...prevList.filter((u) => u.id !== user.id),
        ]
      : prevList.filter((u) => u.id !== user.id);

    setActiveTalent((curr) =>
      curr && curr.id === item.id
        ? {
            ...curr,
            likedByMe: nextLiked,
            likesCount: Math.max(0, prevCount + (nextLiked ? 1 : -1)),
            likedBy: optimisticList,
          }
        : curr
    );

    try {
      const res = await fetch(`/api/talent-of-day/${item.id}/like`, { method: "POST" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setActiveTalent((curr) =>
        curr && curr.id === item.id
          ? {
              ...curr,
              likedByMe: Boolean(data.liked),
              likesCount: Number(data.likesCount) || 0,
              likedBy: Array.isArray(data.likedBy) ? data.likedBy : curr.likedBy,
            }
          : curr
      );
    } catch {
      setActiveTalent((curr) =>
        curr && curr.id === item.id
          ? { ...curr, likedByMe: prevLiked, likesCount: prevCount, likedBy: prevList }
          : curr
      );
    }
  };

  const handleShareWhatsApp = (item: TalentOfDayItem) => {
    const shareText = `⭐ Découvrez le Talent du Jour sur Ligéyalma : ${item.firstName} ${item.lastName} — ${item.trade} !\n\nInscrivez-vous gratuitement et contactez des pros partout au Sénégal 👇\n${APP_HOME_SHARE_URL}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const dialHref = (phone: string) => {
    const clean = phone.replace(/[^\d+]/g, "");
    return clean ? `tel:${clean}` : "#";
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-fade-in-up">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#042412] via-[#0c5a2c] to-[#16a34a] p-5 sm:p-6 text-white shadow-[0_18px_40px_-15px_rgba(6,55,28,0.55)] border border-emerald-300/30">
        <div
          aria-hidden="true"
          className="hero-pattern pointer-events-none absolute inset-0 opacity-50"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-lg shrink-0">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200">
                <Sparkles className="h-3 w-3" />
                Mise en lumière officielle Ligéyalma
              </span>
              <h1 className="mt-1 text-xl sm:text-2xl font-black tracking-tight">
                Talent du Jour
              </h1>
              <p className="text-xs text-emerald-100/90">
                Le professionnel mis à l&apos;honneur aujourd&apos;hui partout au Sénégal
              </p>
            </div>
          </div>

          {/* Admin Only Action Buttons */}
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openCreateForm}
                className="btn-modern btn-gold btn-outline-ink btn-sheen inline-flex items-center gap-1.5 rounded-xl font-extrabold text-xs px-3.5 py-2.5 whitespace-nowrap"
              >
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span>Ajouter nouveau Talent du Jour</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowArchive((prev) => !prev);
                  setShowForm(false);
                }}
                className={`btn-modern btn-outline-ink inline-flex items-center gap-1.5 rounded-xl font-extrabold text-xs px-3.5 py-2.5 whitespace-nowrap ${
                  showArchive ? "btn-dark" : "btn-glass"
                }`}
              >
                <Archive className="h-4 w-4 shrink-0" />
                <span>Archive ({archivedList.length})</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold border ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-rose-50 border-rose-300 text-rose-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Admin Create / Edit Form */}
      {isAdmin && showForm && (
        <form
          onSubmit={handleSubmit}
          className="card-premium rounded-3xl p-5 sm:p-6 space-y-4 border-2 border-brand-300"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {editingId ? "Modifier le Talent du Jour" : "Ajouter un nouveau Talent du Jour"}
              </h2>
              {!editingId && activeTalent && (
                <p className="text-xs text-amber-700 font-semibold mt-0.5">
                  En publiant ce nouveau talent, « {activeTalent.firstName} {activeTalent.lastName}{" "}
                  » sera automatiquement rangé dans les Archives.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
              aria-label="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Optional Link to Existing Ligéyalma Member */}
          <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-3.5 space-y-1.5">
            <label className="block text-xs font-extrabold text-brand-900">
              Associer un compte Ligéyalma (pour le bouton « Contacter » direct)
            </label>
            <select
              value={linkedUserId}
              onChange={(e) => handleSelectLinkedMember(e.target.value)}
              className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-brand-600 focus:outline-none"
            >
              <option value="">
                — Détection automatique par numéro de téléphone ou sans compte lié —
              </option>
              {memberOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} {m.trade ? `(${m.trade})` : ""} • {m.phone || m.city}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-emerald-800/85">
              Sélectionnez le membre dans la liste ou saisissez simplement son numéro ci-dessous :
              son profil Ligéyalma sera lié automatiquement.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Prénom *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ex : Moussa"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nom *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ex : Ndiaye"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Métier *</label>
              <input
                type="text"
                list="talent-trades-datalist"
                required
                value={trade}
                onChange={(e) => setTrade(e.target.value)}
                placeholder="Ex : Électricien bâtiment, Développeur Web..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
              <datalist id="talent-trades-datalist">
                {ALL_TRADES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contact (Téléphone) *
              </label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Ex : 77 123 45 67"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Expériences &amp; réalisations *
            </label>
            <textarea
              required
              rows={4}
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="Décrivez son parcours, ses années d'expérience, ses spécialités et ses chantiers ou réalisations marquantes..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          {/* Photo Upload (max 1.5 Mo) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Photo du Talent (moins de 1,5 Mo — affichée en entier)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="btn-modern btn-glass inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold"
              >
                {uploadingPhoto ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4 text-brand-700" />
                )}
                <span>{photoUrl ? "Changer la photo" : "Choisir une photo"}</span>
              </button>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl(null)}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  Retirer la photo
                </button>
              )}
            </div>
            {photoError && <p className="text-xs font-bold text-rose-600">{photoError}</p>}
            {photoUrl && (
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-2 flex justify-center">
                <img
                  src={photoUrl}
                  alt="Aperçu"
                  className="max-h-64 w-auto object-contain rounded-xl"
                />
              </div>
            )}
          </div>

          {/* Social / Website Links */}
          <div className="space-y-2 pt-1">
            <label className="block text-xs font-extrabold text-slate-800">
              Liens à insérer (optionnels)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Lien TikTok
                </label>
                <input
                  type="text"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/@..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Lien YouTube
                </label>
                <input
                  type="text"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/@..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Lien Facebook
                </label>
                <input
                  type="text"
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://www.facebook.com/..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Site web / Portfolio
                </label>
                <input
                  type="text"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="btn-modern rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-modern btn-primary btn-sheen inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold disabled:opacity-70"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {editingId ? "Enregistrer les modifications" : "Publier le Talent du Jour"}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* ADMIN ARCHIVE VIEW (Hidden completely from regular users) */}
      {isAdmin && showArchive ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Archive className="h-5 w-5 text-brand-700" />
              <span>Archives des Talents du Jour ({archivedList.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowArchive(false)}
              className="btn-modern btn-glass rounded-full px-3.5 py-1.5 text-xs font-extrabold"
            >
              ← Retour au Talent du Jour actif
            </button>
          </div>

          {archivedList.length === 0 ? (
            <div className="card-premium rounded-2xl p-8 text-center text-sm text-slate-500">
              Aucun Talent du Jour archivé pour le moment. Dès que vous publiez un nouveau Talent du
              Jour, le précédent est automatiquement rangé ici.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {archivedList.map((item) => (
                <div
                  key={item.id}
                  className="card-premium rounded-2xl p-4 sm:p-5 space-y-3 border border-slate-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.photoUrl ? (
                        <img
                          src={item.photoUrl}
                          alt={`${item.firstName} ${item.lastName}`}
                          className="h-14 w-14 rounded-2xl object-cover border border-emerald-200 shrink-0"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-2xl bg-emerald-100 text-brand-700 flex items-center justify-center font-black text-lg shrink-0">
                          {item.firstName[0]}
                          {item.lastName[0]}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900">
                            {item.firstName} {item.lastName}
                          </h3>
                          <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            Archivé {item.archivedAt ? `le ${formatDateFr(item.archivedAt)}` : ""}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-brand-700">{item.trade}</p>
                        <p className="text-[11px] text-slate-500">{item.contactPhone}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleRepublish(item)}
                        className="btn-modern btn-primary btn-sheen inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold disabled:opacity-60"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Republier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="btn-modern btn-glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item)}
                        className="btn-modern btn-coral inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Supprimer</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 whitespace-pre-line">
                    {item.experience}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : loading ? (
        <div className="card-premium rounded-3xl p-10 text-center space-y-2">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600 mx-auto" />
          <p className="text-xs font-semibold text-slate-500">Chargement du Talent du Jour...</p>
        </div>
      ) : !activeTalent ? (
        <div className="card-premium rounded-3xl p-8 sm:p-10 text-center space-y-3">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Award className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Aucun Talent du Jour publié pour l&apos;instant
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Revenez bientôt pour découvrir le prochain professionnel mis en lumière sur Ligéyalma !
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateForm}
              className="btn-modern btn-gold btn-outline-ink btn-sheen inline-flex items-center gap-2 rounded-xl font-extrabold text-xs px-5 py-2.5"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Ajouter nouveau Talent du Jour</span>
            </button>
          )}
        </div>
      ) : (
        /* ACTIVE TALENT DU JOUR SHOWCASE CARD */
        <article className="card-premium rounded-3xl overflow-hidden border border-emerald-200/80">
          {/* Top Author / Identity Header */}
          <div className="p-4 sm:p-6 bg-gradient-to-r from-emerald-50/90 via-white to-amber-50/70 border-b border-emerald-100 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  {activeTalent.photoUrl || activeTalent.linkedUser?.avatarUrl ? (
                    <img
                      src={activeTalent.photoUrl || activeTalent.linkedUser?.avatarUrl || ""}
                      alt={`${activeTalent.firstName} ${activeTalent.lastName}`}
                      className="h-14 w-14 sm:h-16 sm:w-16 rounded-full object-cover ring-3 ring-amber-400 shadow-sm"
                    />
                  ) : (
                    <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-gradient-to-br from-brand-500 to-emerald-700 text-white flex items-center justify-center font-black text-xl ring-3 ring-amber-400">
                      {activeTalent.firstName[0]}
                      {activeTalent.lastName[0]}
                    </div>
                  )}
                  {activeTalent.linkedUser && (
                    <span
                      title={
                        activeTalent.linkedUser.isConnected
                          ? "En ligne maintenant"
                          : "Hors ligne"
                      }
                      className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full ring-2 ring-white ${
                        activeTalent.linkedUser.isConnected ? "bg-emerald-500" : "bg-amber-500"
                      }`}
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 leading-tight">
                      {activeTalent.firstName} {activeTalent.lastName}
                    </h2>
                    {activeTalent.linkedUser?.isVerified && (
                      <CheckCircle2 className="h-4.5 w-4.5 text-brand-600 shrink-0" />
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold text-amber-900">
                      <Award className="h-3 w-3 text-amber-600" />
                      Talent du Jour
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold text-brand-700 flex items-center gap-1.5 mt-0.5">
                    <Briefcase className="h-3.5 w-3.5 shrink-0" />
                    <span>{activeTalent.trade}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Publié le {formatDateFr(activeTalent.publishedAt)} • Contact :{" "}
                    <strong className="text-slate-700">{activeTalent.contactPhone}</strong>
                  </p>
                </div>
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(activeTalent)}
                    className="btn-modern btn-glass inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Modifier</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === activeTalent.id}
                    onClick={() => handleArchiveActive(activeTalent)}
                    className="btn-modern inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 px-2.5 py-1.5 text-[11px] font-extrabold"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>Archiver</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === activeTalent.id}
                    onClick={() => handleDelete(activeTalent)}
                    className="btn-modern btn-coral inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Supprimer</span>
                  </button>
                </div>
              )}
            </div>

            {/* Expériences */}
            <div className="rounded-2xl bg-white/95 border border-emerald-100 p-3.5 sm:p-4 space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
                Expériences &amp; Savoir-faire
              </p>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {activeTalent.experience}
              </p>
            </div>

            {/* External Clickable Links (TikTok, YouTube, Facebook, Site web) */}
            {(activeTalent.tiktokUrl ||
              activeTalent.youtubeUrl ||
              activeTalent.facebookUrl ||
              activeTalent.websiteUrl) && (
              <div className="flex flex-wrap items-center gap-2">
                {activeTalent.tiktokUrl && (
                  <a
                    href={activeTalent.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-modern inline-flex items-center gap-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-1.5 text-xs font-extrabold shadow-xs"
                  >
                    <span>TikTok</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {activeTalent.youtubeUrl && (
                  <a
                    href={activeTalent.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-modern inline-flex items-center gap-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 text-xs font-extrabold shadow-xs"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {activeTalent.facebookUrl && (
                  <a
                    href={activeTalent.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-modern inline-flex items-center gap-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 text-xs font-extrabold shadow-xs"
                  >
                    <span>Facebook</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {activeTalent.websiteUrl && (
                  <a
                    href={activeTalent.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-modern inline-flex items-center gap-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 text-xs font-extrabold shadow-xs"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Site web</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Uncropped Photo Container */}
          {activeTalent.photoUrl && (
            <div className="bg-emerald-50/40 px-3 sm:px-6 py-3 flex justify-center border-b border-emerald-100">
              <img
                src={activeTalent.photoUrl}
                alt={`${activeTalent.firstName} ${activeTalent.lastName} — ${activeTalent.trade}`}
                className="w-full max-h-[500px] object-contain rounded-2xl shadow-sm bg-white"
              />
            </div>
          )}

          {/* Action Buttons Footer */}
          <div className="p-4 sm:p-5 bg-white space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {activeTalent.linkedUserId ? (
                <>
                  <Link
                    href={`/messages?peerId=${encodeURIComponent(activeTalent.linkedUserId)}`}
                    prefetch={false}
                    className="btn-modern btn-primary btn-sheen inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    <span>Contacter</span>
                  </Link>
                  <Link
                    href={`/utilisateurs/${encodeURIComponent(activeTalent.linkedUserId)}`}
                    prefetch={false}
                    className="btn-modern btn-glass inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap"
                  >
                    <UserCircle className="h-4 w-4 shrink-0 text-brand-700" />
                    <span>Profil Ligéyalma</span>
                  </Link>
                </>
              ) : (
                <a
                  href={`https://wa.me/${activeTalent.contactPhone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-modern btn-primary btn-sheen inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Contacter</span>
                </a>
              )}

              <a
                href={dialHref(activeTalent.contactPhone)}
                className="btn-modern btn-ocean inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap"
              >
                <PhoneCall className="h-4 w-4 shrink-0" />
                <span>Appeler</span>
              </a>

              <button
                type="button"
                onClick={() => handleToggleLike(activeTalent)}
                className={`btn-modern inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap border ${
                  activeTalent.likedByMe
                    ? "bg-rose-50 border-rose-300 text-rose-600"
                    : "bg-emerald-50 border-emerald-200 text-brand-800 hover:bg-emerald-100"
                }`}
              >
                <Heart
                  className={`h-4 w-4 shrink-0 ${
                    activeTalent.likedByMe ? "fill-rose-500 text-rose-500" : ""
                  }`}
                />
                <span>J&apos;aime {activeTalent.likesCount}</span>
              </button>

              <button
                type="button"
                onClick={() => handleShareWhatsApp(activeTalent)}
                className="btn-modern inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-brand-800 px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap"
              >
                <Share2 className="h-4 w-4 shrink-0" />
                <span>Partager</span>
              </button>
            </div>

            {/* Horizontal Clickable Likers Bar */}
            {activeTalent.likedBy.length > 0 && (
              <button
                type="button"
                onClick={() => setLikersModalItem(activeTalent)}
                className="w-full flex items-center gap-2 overflow-x-auto rounded-xl bg-emerald-50/70 hover:bg-emerald-100/80 border border-emerald-200/70 px-3 py-2 text-left transition"
              >
                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500 shrink-0" />
                <span className="text-[11px] font-bold text-slate-700 whitespace-nowrap">
                  Aimé par{" "}
                  {activeTalent.likedBy
                    .slice(0, 4)
                    .map((l) => l.fullName)
                    .join(", ")}
                  {activeTalent.likedBy.length > 4
                    ? ` et ${activeTalent.likedBy.length - 4} autre(s)`
                    : ""}
                </span>
              </button>
            )}
          </div>
        </article>
      )}

      {/* Full Likers Modal */}
      {likersModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setLikersModalItem(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl border border-emerald-200 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Users className="h-4 w-4 text-rose-500" />
                <span>Personnes ayant aimé ({likersModalItem.likedBy.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => setLikersModalItem(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {likersModalItem.likedBy.map((liker) => (
                <Link
                  key={liker.id}
                  href={`/utilisateurs/${liker.id}`}
                  className="flex items-center gap-2.5 rounded-xl p-2 hover:bg-emerald-50 transition"
                >
                  <img
                    src={liker.avatarUrl || ""}
                    alt={liker.fullName}
                    className="h-9 w-9 rounded-full object-cover bg-emerald-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {liker.fullName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{liker.city}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
