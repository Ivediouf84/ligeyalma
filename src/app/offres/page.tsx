"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Briefcase,
  MapPin,
  PlusCircle,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Wallet,
  Users,
  X,
  ArrowLeft,
  MessageSquare,
  MessageCircle,
  Megaphone,
  ClipboardList,
  ImagePlus,
  Trash2,
  Pencil,
  CheckCheck,
  RotateCcw,
  Check,
  Heart,
  Share2,
  ExternalLink,
} from "lucide-react";
import {
  JOB_CATEGORIES,
  SENEGAL_LOCATIONS,
  RADIUS_OPTIONS,
  formatFCFA,
} from "@/lib/senegal";
import { formatDistanceKm } from "@/lib/geo";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { useAuth } from "@/components/AuthContext";
import { ExternalLinksBar, LinkedText } from "@/components/LinkedText";

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1,5 Mo strict maximum
const APP_HOME_SHARE_URL = "https://ligeyalma.netlify.app/";

interface ProposalItem {
  id: string;
  proposedPrice: number;
  deliveryDelay: string;
  message: string;
  status: string;
  createdAt: string;
  talent: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    city: string;
    neighborhood: string;
    isVerified: boolean;
    talentProfile?: { title: string; ratingAvg: number } | null;
  };
}

interface LikerInfo {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  city: string;
}

interface RequestItem {
  id: string;
  authorId: string;
  kind?: "OFFRE" | "BESOIN" | string;
  title: string;
  category: string;
  description: string;
  imageUrl?: string | null;
  city: string;
  neighborhood: string;
  budgetMin: number;
  budgetMax: number;
  urgency: string;
  contractType: string;
  status: string;
  likesCount?: number;
  likedByMe?: boolean;
  likedBy?: LikerInfo[];
  distanceKm: number;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    isOnline?: boolean;
    isConnected?: boolean;
    isVerified: boolean;
    recruiterProfile?: { companyName: string; companyType: string } | null;
  };
  proposals: ProposalItem[];
}

function normalizeKind(kind?: string): "OFFRE" | "BESOIN" {
  return kind === "OFFRE" ? "OFFRE" : "BESOIN";
}

function OffresContent() {
  const searchParams = useSearchParams();
  const { user, quota, unreadLikes, unreadDomainListings, refreshUser } = useAuth();
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const refreshUserRef = useRef(refreshUser);
  refreshUserRef.current = refreshUser;
  const unreadLikesRef = useRef(unreadLikes);
  unreadLikesRef.current = unreadLikes;
  const unreadDomainRef = useRef(unreadDomainListings);
  unreadDomainRef.current = unreadDomainListings;

  const initialPublier = searchParams.get("publier");
  const initialTabParam = (searchParams.get("tab") || "").toUpperCase();
  const initialSelected = searchParams.get("selected");
  const initialEditId = searchParams.get("edit");
  const editAutoOpenedRef = useRef(false);

  const [activeTab, setActiveTab] = useState<"OFFRE" | "BESOIN">(
    initialTabParam === "OFFRE" || initialPublier === "offre" ? "OFFRE" : "BESOIN"
  );
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [limit, setLimit] = useState(initialSelected || initialEditId ? 150 : 40);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("Tous les domaines");
  const [locationId, setLocationId] = useState(SENEGAL_LOCATIONS[0]?.id || "");
  const [radiusKm, setRadiusKm] = useState(700);
  const [q, setQ] = useState("");

  // Create form state ("OFFRE" | "BESOIN")
  const [showCreate, setShowCreate] = useState(
    initialPublier === "1" || initialPublier === "offre" || initialPublier === "besoin"
  );
  const [createKind, setCreateKind] = useState<"OFFRE" | "BESOIN">(
    initialPublier === "offre" ? "OFFRE" : "BESOIN"
  );
  const [title, setTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Bâtiment, Construction & BTP");
  const [description, setDescription] = useState("");
  const [newLocId, setNewLocId] = useState(SENEGAL_LOCATIONS[0]?.id || "");
  const [budgetMin, setBudgetMin] = useState("25000");
  const [budgetMax, setBudgetMax] = useState("60000");
  const [urgency, setUrgency] = useState("Urgent (24h)");
  const [contractType, setContractType] = useState("Mission ponctuelle");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingStatusId, setTogglingStatusId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [likersModalItem, setLikersModalItem] = useState<RequestItem | null>(null);

  // Full Detail View state (null = show List, string = show Detail with Back button)
  const [detailId, setDetailId] = useState<string | null>(initialSelected);

  // Proposal form state
  const [propPrice, setPropPrice] = useState("35000");
  const [propDelay, setPropDelay] = useState("Aujourd'hui / Demain");
  const [propMessage, setPropMessage] = useState("");
  const [sendingProp, setSendingProp] = useState(false);

  const loadRequests = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const loc = SENEGAL_LOCATIONS.find((l) => l.id === locationId) || SENEGAL_LOCATIONS[0];
        const params = new URLSearchParams({
          lat: String(loc.lat),
          lng: String(loc.lng),
          radiusKm: String(radiusKm),
          category,
          limit: String(limit),
          markLikesRead: "1",
        });
        if (q.trim()) params.set("q", q.trim());

        const res = await fetch(`/api/requests?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        const list: RequestItem[] = data.requests || [];
        setRequests(list);
        setHasMore(Boolean(data.hasMore));
        if (unreadLikesRef.current > 0 || unreadDomainRef.current > 0) {
          refreshUserRef.current();
        }
        if (initialSelected) {
          const found = list.find((r) => r.id === initialSelected);
          if (found) {
            setActiveTab(normalizeKind(found.kind));
          }
        }
      } catch (e) {
        if ((e as { name?: string })?.name !== "AbortError") {
          console.error(e);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [locationId, radiusKm, category, q, limit, initialSelected]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      loadRequests(controller.signal);
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadRequests]);

  const offresList = requests.filter((r) => normalizeKind(r.kind) === "OFFRE");
  const besoinsList = requests.filter((r) => normalizeKind(r.kind) === "BESOIN");
  const currentList = activeTab === "OFFRE" ? offresList : besoinsList;

  const selectedRequest = detailId ? requests.find((r) => r.id === detailId) || null : null;

  const openPublishForm = (kind: "OFFRE" | "BESOIN") => {
    setEditingId(null);
    setCreateKind(kind);
    setTitle("");
    setDescription("");
    setImageUrl(null);
    setImageError(null);
    setShowCreate(true);
    setDetailId(null);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openEditForm = useCallback((item: RequestItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const matchedLoc = SENEGAL_LOCATIONS.find(
      (l) => l.city === item.city && l.neighborhood === item.neighborhood
    );
    setEditingId(item.id);
    setCreateKind(normalizeKind(item.kind));
    setTitle(item.title);
    setNewCategory(item.category);
    setDescription(item.description);
    setImageUrl(item.imageUrl || null);
    setImageError(null);
    setNewLocId(matchedLoc?.id || SENEGAL_LOCATIONS[0]?.id || "");
    setBudgetMin(String(item.budgetMin));
    setBudgetMax(String(item.budgetMax));
    setUrgency(item.urgency);
    setContractType(item.contractType);
    setShowCreate(true);
    setDetailId(null);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (!initialEditId || editAutoOpenedRef.current || !user || requests.length === 0) return;
    const found = requests.find(
      (r) => r.id === initialEditId && (r.authorId === user.id || user.isAdmin)
    );
    if (found) {
      editAutoOpenedRef.current = true;
      openEditForm(found);
    }
  }, [initialEditId, user, requests, openEditForm]);

  const openDetail = (item: RequestItem) => {
    setActiveTab(normalizeKind(item.kind));
    setDetailId(item.id);
    setShowCreate(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImageError(null);

    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      setImageError("Format non supporté. Choisissez une image JPG, PNG ou WebP.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError(
        `Image trop lourde (${(file.size / (1024 * 1024)).toFixed(2)} Mo). Maximum autorisé : 1,5 Mo.`
      );
      return;
    }

    setUploadingImage(true);
    try {
      const compressed = await compressImageToDataUrl(file, 960, 720, 0.78);
      setImageUrl(compressed);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Erreur lors du traitement de l'image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteRequest = async (
    e: React.MouseEvent,
    item: RequestItem
  ) => {
    e.stopPropagation();
    const label = normalizeKind(item.kind) === "OFFRE" ? "cette offre" : "ce besoin";
    if (!confirm(`Voulez-vous vraiment supprimer définitivement ${label} (« ${item.title} ») ?`)) {
      return;
    }
    setDeletingId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/requests/${item.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback(data.error || "Impossible de supprimer cette publication.");
        return;
      }
      if (detailId === item.id) {
        setDetailId(null);
      }
      setFeedback("Publication supprimée avec succès.");
      await loadRequests();
      await refreshUser();
    } catch {
      setFeedback("Erreur réseau lors de la suppression.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleStatus = async (e: React.MouseEvent, item: RequestItem) => {
    e.stopPropagation();
    const nextStatus = item.status === "CLOSED" ? "OPEN" : "CLOSED";
    setTogglingStatusId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/requests/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback(data.error || "Impossible de changer le statut.");
        return;
      }
      setRequests((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, status: nextStatus } : r))
      );
      setFeedback(
        nextStatus === "CLOSED"
          ? "Publication marquée comme Terminée / Pourvue. Elle reste visible en historique sans nouveaux contacts."
          : "Publication réouverte aux contacts et devis !"
      );
    } catch {
      setFeedback("Erreur réseau lors de la mise à jour du statut.");
    } finally {
      setTogglingStatusId(null);
    }
  };

  // Partage direct vers WhatsApp pointant sur la page d'accueil de l'application (prêt à s'inscrire)
  const handleShareWhatsApp = (e: React.MouseEvent, item: RequestItem) => {
    e.stopPropagation();
    const isOffre = normalizeKind(item.kind) === "OFFRE";
    const label = isOffre ? "OFFRE" : "BESOIN";
    const excerpt =
      item.description.length > 140
        ? `${item.description.slice(0, 137)}...`
        : item.description;
    const budgetText =
      item.budgetMax > 0
        ? `${formatFCFA(item.budgetMin)} – ${formatFCFA(item.budgetMax)}`
        : "À négocier";
    const msg = [
      `🟢 *${label} sur Ligéyalma Sénégal*`,
      `📌 *${item.title}*`,
      `📍 ${item.city}, ${item.neighborhood}`,
      `💰 ${budgetText}`,
      ``,
      excerpt,
      ``,
      `👉 Inscris-toi gratuitement sur Ligéyalma pour voir l'annonce, contacter l'auteur ou trouver des clients près de chez toi :`,
      APP_HOME_SHARE_URL,
    ].join("\n");
    const waUrl = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  // Instant optimistic J'aime toggle on Offers & Needs (updates counter + likers names list immediately)
  const handleToggleLike = async (e: React.MouseEvent, item: RequestItem) => {
    e.stopPropagation();
    if (!user) {
      setFeedback("Connectez-vous pour aimer une offre ou un besoin.");
      return;
    }
    const prevLiked = Boolean(item.likedByMe);
    const prevCount = item.likesCount ?? 0;
    const prevLikers = item.likedBy || [];
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));
    const meAsLiker: LikerInfo = {
      id: user.id,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      city: user.city,
    };
    const nextLikers = nextLiked
      ? [meAsLiker, ...prevLikers.filter((l) => l.id !== user.id)]
      : prevLikers.filter((l) => l.id !== user.id);

    setRequests((prev) =>
      prev.map((r) =>
        r.id === item.id
          ? { ...r, likedByMe: nextLiked, likesCount: nextCount, likedBy: nextLikers }
          : r
      )
    );

    try {
      const res = await fetch(`/api/requests/${encodeURIComponent(item.id)}/like`, {
        method: "POST",
      });
      if (!res.ok) {
        setRequests((prev) =>
          prev.map((r) =>
            r.id === item.id
              ? { ...r, likedByMe: prevLiked, likesCount: prevCount, likedBy: prevLikers }
              : r
          )
        );
        return;
      }
      const data = await res.json();
      setRequests((prev) =>
        prev.map((r) =>
          r.id === item.id
            ? {
                ...r,
                likedByMe: Boolean(data.liked),
                likesCount:
                  typeof data.likesCount === "number" ? data.likesCount : nextCount,
                likedBy: Array.isArray(data.likedBy) ? data.likedBy : nextLikers,
              }
            : r
        )
      );
    } catch {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === item.id
            ? { ...r, likedByMe: prevLiked, likesCount: prevCount, likedBy: prevLikers }
            : r
        )
      );
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user) {
      setFeedback("Connectez-vous ou créez un compte pour publier une offre ou un besoin.");
      return;
    }
    setSubmitting(true);
    const loc = SENEGAL_LOCATIONS.find((l) => l.id === newLocId) || SENEGAL_LOCATIONS[0];
    const isEditing = Boolean(editingId);
    const res = await fetch(isEditing ? `/api/requests/${editingId}` : "/api/requests", {
      method: isEditing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: createKind,
        title,
        category: newCategory,
        description,
        imageUrl,
        city: loc.city,
        neighborhood: loc.neighborhood,
        lat: loc.lat,
        lng: loc.lng,
        budgetMin: Math.max(0, Number(budgetMin) || 0),
        budgetMax: Math.max(0, Number(budgetMax) || 0),
        urgency,
        contractType,
      }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setFeedback(
        data.error ||
          (isEditing ? "Erreur lors de la modification" : "Erreur lors de la publication")
      );
      return;
    }
    setTitle("");
    setDescription("");
    setImageUrl(null);
    setImageError(null);
    setEditingId(null);
    setShowCreate(false);
    setActiveTab(createKind);
    setFeedback(
      isEditing
        ? createKind === "OFFRE"
          ? "Votre offre a été modifiée avec succès !"
          : "Votre besoin a été modifié avec succès !"
        : createKind === "OFFRE"
        ? "Votre offre a été publiée et géolocalisée sur Ligéyalma !"
        : "Votre besoin a été publié et géolocalisé sur Ligéyalma !"
    );
    await loadRequests();
    await refreshUser();
  };

  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    if (!user) {
      setFeedback("Connectez-vous ou créez un compte pour envoyer un devis.");
      return;
    }
    setSendingProp(true);
    const res = await fetch(`/api/requests/${selectedRequest.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposedPrice: Number(propPrice) || 15000,
        deliveryDelay: propDelay,
        message: propMessage,
      }),
    });
    const data = await res.json();
    setSendingProp(false);
    if (!res.ok) {
      setFeedback(data.error || "Impossible d'envoyer le devis");
      return;
    }
    setPropMessage("");
    setFeedback("Votre devis a été envoyé avec notification directe !");
    await loadRequests();
    refreshUser();
  };

  const handleProposalAction = async (proposalId: string, action: "ACCEPT" | "REJECT") => {
    if (!selectedRequest) return;
    const res = await fetch(`/api/requests/${selectedRequest.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalId, action }),
    });
    if (res.ok) {
      setFeedback(
        action === "ACCEPT"
          ? "Devis accepté ! Le prestataire a reçu un message automatique."
          : "Devis refusé."
      );
      await loadRequests();
      refreshUser();
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner premium avec 2 boutons brillants côte à côte : Publier une offre + Publier un besoin */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#063f1c] via-[#0e7a34] to-[#16a34a] p-4 sm:p-6 text-white shadow-[0_18px_40px_-16px_rgba(6,55,28,0.5)] border border-emerald-300/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-fade-in-up">
        <div aria-hidden="true" className="hero-pattern pointer-events-none absolute inset-0 opacity-50" />
        <div className="relative z-10">
          <h1 className="text-lg sm:text-2xl font-extrabold flex items-center gap-2">
            <Briefcase className="h-5 w-5 sm:h-6 sm:w-6 text-amber-300 shrink-0" />
            <span>Offres &amp; Besoins au Sénégal</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-emerald-50/95">
            Consultez les offres et besoins séparément, publiez gratuitement et contactez directement
            les auteurs.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openPublishForm("OFFRE")}
            className="btn-modern btn-gold btn-outline-ink btn-sheen inline-flex items-center justify-center gap-1.5 rounded-2xl font-extrabold text-xs sm:text-sm px-3.5 sm:px-5 py-3 whitespace-nowrap"
          >
            <Megaphone className="h-4 w-4 shrink-0" />
            <span>Publier une offre</span>
          </button>
          <button
            type="button"
            onClick={() => openPublishForm("BESOIN")}
            className="btn-modern btn-glass btn-outline-ink btn-sheen inline-flex items-center justify-center gap-1.5 rounded-2xl font-extrabold text-xs sm:text-sm px-3.5 sm:px-5 py-3 whitespace-nowrap"
          >
            <PlusCircle className="h-4 w-4 text-brand-700 shrink-0" />
            <span>Publier un besoin</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-brand-50 border border-brand-200 px-4 py-3 text-xs sm:text-sm font-semibold text-brand-900 flex flex-wrap items-center justify-between gap-2">
          <span>{feedback}</span>
          <div className="flex items-center gap-2">
            {feedback.toLowerCase().includes("plan gratuit") && (
              <Link
                href="/abonnement"
                className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-3 py-1.5"
              >
                Passer en illimité →
              </Link>
            )}
            {feedback.toLowerCase().includes("messages") && (
              <Link
                href="/messages"
                className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-3 py-1.5"
              >
                Voir mes messages →
              </Link>
            )}
            <button onClick={() => setFeedback(null)} className="text-brand-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Formulaire de publication (Offre ou Besoin) */}
      {showCreate && (
        <form
          onSubmit={handlePublish}
          className="rounded-2xl bg-white p-4 sm:p-5 border border-brand-200 shadow-card space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  createKind === "OFFRE"
                    ? "bg-amber-100 text-amber-900"
                    : "bg-emerald-100 text-brand-800"
                }`}
              >
                {editingId
                  ? createKind === "OFFRE"
                    ? "Modifier l'Offre"
                    : "Modifier le Besoin"
                  : createKind === "OFFRE"
                  ? "Nouvelle Offre"
                  : "Nouveau Besoin"}
              </span>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                {editingId
                  ? createKind === "OFFRE"
                    ? "Modifier mon offre"
                    : "Modifier mon besoin"
                  : createKind === "OFFRE"
                  ? "Publier une offre (emploi ou service)"
                  : "Publier un besoin de service"}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setCreateKind("OFFRE")}
                  className={`rounded-lg px-3 py-1 transition ${
                    createKind === "OFFRE" ? "bg-amber-400 text-slate-950" : "text-slate-600"
                  }`}
                >
                  Offre
                </button>
                <button
                  type="button"
                  onClick={() => setCreateKind("BESOIN")}
                  className={`rounded-lg px-3 py-1 transition ${
                    createKind === "BESOIN" ? "bg-brand-600 text-white" : "text-slate-600"
                  }`}
                >
                  Besoin
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!user && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-center justify-between gap-2">
              <span>Vous devez être connecté pour publier.</span>
              <Link href="/connexion" className="font-extrabold text-brand-700 hover:underline">
                Se connecter →
              </Link>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {createKind === "OFFRE" ? "Titre de l'offre *" : "Titre du besoin *"}
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  createKind === "OFFRE"
                    ? "Ex: Offre d'emploi Commercial, Services plomberie 24/7..."
                    : "Ex: Réparation fuite d'eau cuisine, Création site web..."
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Catégorie *</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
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
                Localisation (Sénégal) *
              </label>
              <select
                value={newLocId}
                onChange={(e) => setNewLocId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              >
                {SENEGAL_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {createKind === "OFFRE" ? "Tarif / Salaire min (FCFA)" : "Budget min (FCFA)"}
                </label>
                <input
                  type="number"
                  min={0}
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {createKind === "OFFRE" ? "Tarif / Salaire max (FCFA)" : "Budget max (FCFA)"}
                </label>
                <input
                  type="number"
                  min={0}
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Disponibilité / Urgence</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                <option>Urgent (24h)</option>
                <option>Cette semaine</option>
                <option>Ce mois</option>
                <option>Permanent (CDI/CDD)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Type</label>
              <select
                value={contractType}
                onChange={(e) => setContractType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                <option>Mission ponctuelle</option>
                <option>Prestation de service</option>
                <option>Freelance</option>
                <option>Temps partiel</option>
                <option>CDI / CDD</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Description détaillée *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                createKind === "OFFRE"
                  ? "Décrivez votre offre et collez vos liens si besoin (TikTok, Facebook, YouTube, site web...)"
                  : "Décrivez votre besoin et collez vos liens si besoin (TikTok, Facebook, YouTube, site web...)"
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Astuce : les liens insérés (site web, Facebook, TikTok, YouTube, Instagram...)
              deviennent automatiquement cliquables.
            </p>
          </div>

          {/* Boxe d'ajout d'une seule image (< 1,5 Mo) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Ajouter une image <span className="font-normal text-slate-400">(facultatif • 1 image max, moins de 1,5 Mo)</span>
            </label>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageSelect}
              className="hidden"
            />

            {imageUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-brand-200 bg-slate-50 max-w-md">
                <div className="w-full flex items-center justify-center bg-slate-100/70 p-2">
                  <img
                    src={imageUrl}
                    alt="Aperçu de votre image"
                    className="w-full h-auto max-h-72 object-contain rounded-lg"
                  />
                </div>
                <div className="p-2 bg-white/95 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="text-xs font-bold text-brand-700 hover:underline"
                  >
                    Changer l&apos;image
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl(null);
                      setImageError(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold px-2.5 py-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Retirer</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => imageInputRef.current?.click()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 hover:border-brand-500 bg-slate-50 hover:bg-emerald-50/40 px-4 py-3 text-xs font-bold text-slate-700 transition"
              >
                <ImagePlus className="h-4 w-4 text-brand-600 shrink-0" />
                <span>
                  {uploadingImage
                    ? "Traitement de l'image..."
                    : "Insérer 1 image (JPG, PNG ou WebP • < 1,5 Mo)"}
                </span>
              </button>
            )}

            {imageError && (
              <p className="text-xs font-bold text-rose-600">{imageError}</p>
            )}
          </div>

          {/* Rappel du quota mensuel de publications */}
          {user && !user.isAdmin && quota && quota.limits.publications > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>
                Publications ce mois-ci :{" "}
                <strong className="text-slate-900">
                  {quota.usage.publications} / {quota.limits.publications}
                </strong>{" "}
                ({user.plan === "FREE" ? "Plan Gratuit : 3/mois" : "Plan 1 000 FCFA : 10/mois"})
              </span>
              <Link href="/abonnement" className="font-extrabold text-brand-700 hover:underline">
                Voir les plans →
              </Link>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setEditingId(null);
              }}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-xl font-extrabold text-sm px-6 py-2.5 shadow-sm transition ${
                createKind === "OFFRE"
                  ? "bg-amber-400 hover:bg-amber-300 text-slate-950"
                  : "bg-brand-600 hover:bg-brand-700 text-white"
              }`}
            >
              {submitting
                ? editingId
                  ? "Enregistrement..."
                  : "Publication..."
                : editingId
                ? "Enregistrer les modifications"
                : createKind === "OFFRE"
                ? "Publier l'offre"
                : "Publier le besoin"}
            </button>
          </div>
        </form>
      )}

      {/* VUE DÉTAILLÉE D'UNE OFFRE OU D'UN BESOIN (avec bouton Retour bien visible) */}
      {selectedRequest ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setDetailId(null)}
              className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-800 shadow-xs transition"
            >
              <ArrowLeft className="h-4 w-4 text-brand-600" />
              <span>
                Retour à la liste des{" "}
                {normalizeKind(selectedRequest.kind) === "OFFRE" ? "offres" : "besoins"}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {user && (user.id === selectedRequest.authorId || user.isAdmin) && (
                <>
                  <button
                    type="button"
                    disabled={togglingStatusId === selectedRequest.id}
                    onClick={(e) => handleToggleStatus(e, selectedRequest)}
                    className="btn-modern inline-flex items-center gap-1.5 rounded-2xl bg-[#e5faec] hover:bg-[#d5f5e0] text-[#0b5d2a] font-extrabold text-xs px-3 py-2"
                  >
                    <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#149644] text-white shrink-0">
                      {selectedRequest.status === "CLOSED" ? (
                        <RotateCcw className="h-2.5 w-2.5" />
                      ) : (
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      )}
                    </span>
                    <span>
                      {selectedRequest.status === "CLOSED" ? "Réouvrir" : "Terminé"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => openEditForm(selectedRequest, e)}
                    className="btn-modern inline-flex items-center gap-1.5 rounded-2xl bg-white hover:bg-emerald-50 border-[1.5px] border-[#0b6b2e] text-[#0b5d2a] font-extrabold text-xs px-3 py-2"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#0b6b2e]" />
                    <span>Modifier</span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === selectedRequest.id}
                    onClick={(e) => handleDeleteRequest(e, selectedRequest)}
                    className="btn-modern inline-flex items-center gap-1.5 rounded-2xl bg-[#fdecef] hover:bg-[#fbd5dc] text-[#b91c3c] font-extrabold text-xs px-3 py-2"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#b91c3c]" />
                    <span>
                      {deletingId === selectedRequest.id ? "Suppression..." : "Supprimer"}
                    </span>
                  </button>
                </>
              )}
              {user && (
                <>
                  <button
                    type="button"
                    onClick={(e) => handleToggleLike(e, selectedRequest)}
                    className={`btn-modern inline-flex items-center gap-1.5 rounded-2xl font-extrabold text-xs px-3.5 py-2 ${
                      selectedRequest.likedByMe
                        ? "bg-[#fdecef] text-[#b91c3c]"
                        : "bg-[#e5faec] hover:bg-[#d5f5e0] text-[#0b5d2a]"
                    }`}
                    title={selectedRequest.likedByMe ? "Retirer mon J'aime" : "Aimer cette publication"}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        selectedRequest.likedByMe
                          ? "fill-[#b91c3c] text-[#b91c3c]"
                          : "fill-[#0b6b2e] text-[#0b6b2e]"
                      }`}
                    />
                    <span>J&apos;aime {selectedRequest.likesCount ?? 0}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleShareWhatsApp(e, selectedRequest)}
                    className="btn-modern inline-flex items-center gap-1.5 rounded-2xl bg-[#e5faec] hover:bg-[#d5f5e0] text-[#0b5d2a] font-extrabold text-xs px-3.5 py-2"
                    title="Partager sur WhatsApp"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#0b6b2e]" />
                    <span>Partager</span>
                  </button>
                </>
              )}
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  normalizeKind(selectedRequest.kind) === "OFFRE"
                    ? "bg-amber-100 text-amber-900 border border-amber-200"
                    : "bg-emerald-100 text-brand-800 border border-brand-200"
                }`}
              >
                {normalizeKind(selectedRequest.kind) === "OFFRE" ? "OFFRE" : "BESOIN"}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 sm:p-6 border border-slate-200/80 shadow-card space-y-4">
            {/* 1. Profil & Nom de l'auteur + Budget EN HAUT */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-100">
              <Link
                href={`/utilisateurs/${selectedRequest.author.id}`}
                className="flex items-center gap-3 group"
              >
                <div className="relative shrink-0">
                  <img
                    src={selectedRequest.author.avatarUrl || ""}
                    alt={selectedRequest.author.fullName}
                    className="h-11 w-11 rounded-full object-cover ring-2 ring-white shadow-xs"
                  />
                  <span
                    title={
                      selectedRequest.author.isConnected ? "En ligne maintenant" : "Hors ligne"
                    }
                    className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                      selectedRequest.author.isConnected ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-slate-900 group-hover:text-brand-700 flex items-center gap-1">
                    {selectedRequest.author.recruiterProfile?.companyName ||
                      selectedRequest.author.fullName}
                    {selectedRequest.author.isVerified && (
                      <CheckCircle2 className="h-4 w-4 text-brand-600" />
                    )}
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-brand-600" />
                    {selectedRequest.city}, {selectedRequest.neighborhood} (
                    {formatDistanceKm(selectedRequest.distanceKm)})
                  </p>
                </div>
              </Link>

              <div className="text-left sm:text-right">
                <p className="text-xs text-slate-500 flex items-center sm:justify-end gap-1">
                  <Wallet className="h-3.5 w-3.5 text-brand-600" />
                  {normalizeKind(selectedRequest.kind) === "OFFRE"
                    ? "Tarif / Salaire"
                    : "Budget estimé"}
                </p>
                <p className="text-base font-extrabold text-brand-700">
                  {formatFCFA(selectedRequest.budgetMin)} – {formatFCFA(selectedRequest.budgetMax)}
                </p>
              </div>
            </div>

            {/* 2. Nom de la pub (Titre) + Badges */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-50 border border-brand-200 px-3 py-0.5 text-xs font-bold text-brand-700">
                  {selectedRequest.category}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
                  {selectedRequest.contractType}
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                    selectedRequest.status === "CLOSED" || selectedRequest.status === "COMPLETED"
                      ? "bg-slate-200 text-slate-700"
                      : "bg-emerald-50 text-brand-700"
                  }`}
                >
                  {selectedRequest.status === "CLOSED" || selectedRequest.status === "COMPLETED"
                    ? "✓ Terminé / Pourvu"
                    : selectedRequest.status === "OPEN"
                    ? selectedRequest.urgency
                    : "En cours"}
                </span>
              </div>
              <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-slate-900">
                <LinkedText text={selectedRequest.title} />
              </h2>
            </div>

            {/* 3. Description complète AVANT l'image (liens cliquables) */}
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Description complète
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                <LinkedText text={selectedRequest.description} />
              </p>
              <ExternalLinksBar text={`${selectedRequest.title}\n${selectedRequest.description}`} />
            </div>

            {/* 4. Image jointe (affichage intégral non rogné) APRÈS la description */}
            {selectedRequest.imageUrl && (
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50/90 p-2 flex items-center justify-center">
                <img
                  src={selectedRequest.imageUrl}
                  alt={selectedRequest.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto max-h-[70vh] object-contain rounded-xl"
                />
              </div>
            )}

            {/* Liste horizontale cliquable des personnes qui ont aimé */}
            {selectedRequest.likedBy && selectedRequest.likedBy.length > 0 && (
              <button
                type="button"
                onClick={() => setLikersModalItem(selectedRequest)}
                className="w-full flex items-center gap-2 rounded-xl bg-rose-50/60 hover:bg-rose-50 border border-rose-200/70 px-3 py-2 text-left text-xs text-slate-700 transition overflow-x-auto"
              >
                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500 shrink-0" />
                <span className="whitespace-nowrap">
                  Aimé par{" "}
                  <strong className="text-slate-900">
                    {selectedRequest.likedBy
                      .slice(0, 4)
                      .map((l) => l.fullName)
                      .join(", ")}
                  </strong>
                  {selectedRequest.likedBy.length > 4
                    ? ` et ${selectedRequest.likedBy.length - 4} autre${
                        selectedRequest.likedBy.length - 4 > 1 ? "s" : ""
                      }`
                    : ""}
                </span>
                <span className="ml-auto text-[11px] font-extrabold text-brand-700 whitespace-nowrap shrink-0">
                  Voir la liste →
                </span>
              </button>
            )}

            {/* Bouton Contacter directement -> ouvre la messagerie du publieur (ou bandeau Terminé) */}
            {user?.id !== selectedRequest.authorId &&
              (selectedRequest.status === "CLOSED" || selectedRequest.status === "COMPLETED" ? (
                <div className="rounded-2xl bg-slate-100 border border-slate-200 p-4 text-xs font-bold text-slate-700 flex items-center gap-2">
                  <CheckCheck className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>
                    Cette publication a été marquée comme <strong>Terminée / Pourvue</strong> par
                    son auteur. Elle n&apos;accepte plus de nouveaux contacts ni devis.
                  </span>
                </div>
              ) : (
                <div className="rounded-2xl bg-emerald-50/70 border border-brand-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-brand-900 flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-brand-600" />
                      <span>Discuter directement avec {selectedRequest.author.fullName}</span>
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Ouvrez la messagerie pour discuter en direct avec l&apos;auteur de cette
                      publication.
                    </p>
                  </div>
                  <Link
                    href={`/messages?peerId=${selectedRequest.authorId}`}
                    prefetch={false}
                    className="btn-modern inline-flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 shadow-sm shrink-0"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>Contacter</span>
                  </Link>
                </div>
              ))}

            {/* Devis reçus */}
            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 mb-3">
                <Users className="h-4 w-4 text-brand-600" />
                Devis reçus ({selectedRequest.proposals.length})
              </h3>

              {selectedRequest.proposals.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  Aucun devis pour le moment.
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedRequest.proposals.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={p.talent.avatarUrl || ""}
                            alt={p.talent.fullName}
                            className="h-9 w-9 rounded-full object-cover"
                          />
                          <div>
                            <Link
                              href={`/utilisateurs/${p.talent.id}`}
                              className="text-sm font-bold text-slate-900 hover:text-brand-700"
                            >
                              {p.talent.fullName}
                            </Link>
                            <p className="text-[11px] text-slate-500">
                              {p.talent.talentProfile?.title || "Prestataire"} • {p.talent.city}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-extrabold text-brand-700">
                            {formatFCFA(p.proposedPrice)}
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-center justify-end gap-1">
                            <Clock className="h-3 w-3" /> {p.deliveryDelay}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700">{p.message}</p>

                      <div className="flex items-center justify-between pt-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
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

                        {user?.id === selectedRequest.authorId && p.status === "PENDING" && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleProposalAction(p.id, "ACCEPT")}
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-3 py-1.5"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Accepter
                            </button>
                            <button
                              onClick={() => handleProposalAction(p.id, "REJECT")}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:bg-rose-50 text-slate-600 text-xs font-bold px-3 py-1.5"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Refuser
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Formulaire d'envoi de devis optionnel (uniquement si publication OUVERTE) */}
            {user &&
              selectedRequest.status === "OPEN" &&
              user.id !== selectedRequest.authorId &&
              user.role !== "RECRUITER" && (
              <form
                onSubmit={handleSendProposal}
                className="border-t border-slate-100 pt-4 space-y-3"
              >
                <h3 className="text-sm font-extrabold text-slate-900">
                  Envoyer un devis FCFA (facultatif)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tarif proposé (FCFA)
                    </label>
                    <input
                      type="number"
                      required
                      min={1000}
                      value={propPrice}
                      onChange={(e) => setPropPrice(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Disponibilité / Délai
                    </label>
                    <input
                      required
                      value={propDelay}
                      onChange={(e) => setPropDelay(e.target.value)}
                      placeholder="Ex: Aujourd'hui à 15h, 3 jours..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <textarea
                  required
                  rows={2}
                  value={propMessage}
                  onChange={(e) => setPropMessage(e.target.value)}
                  placeholder="Précisez ce qui est inclus dans votre devis..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={sendingProp}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm px-5 py-2.5 shadow-sm"
                >
                  <Send className="h-4 w-4" />
                  <span>{sendingProp ? "Envoi..." : "Envoyer mon devis"}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Onglets séparés : OFFRES vs BESOINS — couleurs spécifiques animées + ligne noire légère */}
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-white/95 p-2 border border-emerald-900/10 shadow-card">
            <button
              type="button"
              onClick={() => setActiveTab("OFFRE")}
              className={`btn-modern btn-tab-offre flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs sm:text-sm font-extrabold ${
                activeTab === "OFFRE"
                  ? "ring-2 ring-slate-900/20 scale-[1.01]"
                  : "opacity-80 hover:opacity-100"
              }`}
            >
              <Megaphone className="h-4 w-4 shrink-0" />
              <span>Offres</span>
              <span className="rounded-full bg-slate-950/15 text-slate-950 px-2 py-0.5 text-[11px] font-extrabold">
                {offresList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("BESOIN")}
              className={`btn-modern btn-tab-besoin flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs sm:text-sm font-extrabold ${
                activeTab === "BESOIN"
                  ? "ring-2 ring-slate-900/20 scale-[1.01]"
                  : "opacity-80 hover:opacity-100"
              }`}
            >
              <ClipboardList className="h-4 w-4 shrink-0" />
              <span>Besoins</span>
              <span className="rounded-full bg-white/25 text-white px-2 py-0.5 text-[11px] font-extrabold">
                {besoinsList.length}
              </span>
            </button>
          </div>

          {/* Barre de filtres */}
          <div className="rounded-2xl bg-white p-3.5 border border-slate-200/80 shadow-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold"
            >
              {SENEGAL_LOCATIONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold"
            >
              {JOB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filtrer par mot-clé..."
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            />
          </div>

          {/* Liste des Offres ou des Besoins */}
          {loading && requests.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-44 rounded-2xl bg-white animate-pulse" />
              ))}
            </div>
          ) : currentList.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 sm:p-10 text-center border border-slate-200 shadow-card space-y-3">
              <p className="text-sm font-extrabold text-slate-800">
                {activeTab === "OFFRE"
                  ? "Aucune offre publiée pour le moment dans ce rayon."
                  : "Aucun besoin publié pour le moment dans ce rayon."}
              </p>
              <button
                type="button"
                onClick={() => openPublishForm(activeTab)}
                className={`inline-flex items-center gap-2 rounded-xl font-extrabold text-xs sm:text-sm px-5 py-2.5 shadow-sm transition ${
                  activeTab === "OFFRE"
                    ? "bg-amber-400 hover:bg-amber-300 text-slate-950"
                    : "bg-brand-600 hover:bg-brand-700 text-white"
                }`}
              >
                <PlusCircle className="h-4 w-4" />
                <span>
                  {activeTab === "OFFRE" ? "Publier la première offre" : "Publier le premier besoin"}
                </span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {currentList.map((req) => {
                const isOffre = normalizeKind(req.kind) === "OFFRE";
                return (
                  <div
                    key={req.id}
                    onClick={() => openDetail(req)}
                    className="group card-premium rounded-3xl p-3.5 sm:p-5 cursor-pointer flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2.5">
                      {/* 1. EN HAUT : Profil + Nom de l'auteur + badges */}
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/utilisateurs/${req.author.id}`}
                          prefetch={false}
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-2.5 min-w-0 group/author"
                        >
                          <div className="relative shrink-0">
                            <img
                              src={req.author.avatarUrl || ""}
                              alt={req.author.fullName}
                              className="h-9 w-9 rounded-full object-cover ring-2 ring-emerald-100"
                            />
                            <span
                              title={req.author.isConnected ? "En ligne maintenant" : "Hors ligne"}
                              className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                                req.author.isConnected ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover/author:text-brand-700 truncate flex items-center gap-1">
                              <span className="truncate">{req.author.fullName}</span>
                              {req.author.isVerified && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                              )}
                            </p>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 text-brand-600 shrink-0" />
                              <span className="truncate">
                                {req.city}, {req.neighborhood} ({formatDistanceKm(req.distanceKm)})
                              </span>
                            </p>
                          </div>
                        </Link>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              isOffre
                                ? "bg-amber-100 text-amber-900"
                                : "bg-emerald-100 text-brand-800"
                            }`}
                          >
                            {isOffre ? "OFFRE" : "BESOIN"}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              req.status === "CLOSED" || req.status === "COMPLETED"
                                ? "bg-slate-200 text-slate-700"
                                : "bg-emerald-50 text-brand-700"
                            }`}
                          >
                            {req.status === "CLOSED" || req.status === "COMPLETED"
                              ? "✓ Terminé"
                              : req.status === "OPEN"
                              ? req.urgency
                              : "En cours"}
                          </span>
                        </div>
                      </div>

                      {/* 2. Nom de la pub (Titre) + Catégorie + Budget */}
                      <div>
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-brand-700 transition leading-snug">
                          <LinkedText text={req.title} />
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                          <span className="font-extrabold text-brand-700">
                            {formatFCFA(req.budgetMin)} – {formatFCFA(req.budgetMax)}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {req.category}
                          </span>
                        </div>
                      </div>

                      {/* 3. Description AVANT l'image (liens web & réseaux cliquables) */}
                      <div className="space-y-1.5">
                        <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                          <LinkedText text={req.description} />
                        </p>
                        <ExternalLinksBar
                          text={`${req.title}\n${req.description}`}
                          compact
                        />
                      </div>

                      {/* 4. Image intégrale (non rognée) APRÈS la description */}
                      {req.imageUrl && (
                        <div className="rounded-xl overflow-hidden border border-slate-100 bg-slate-50/90 p-1.5 flex items-center justify-center">
                          <img
                            src={req.imageUrl}
                            alt={req.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-auto max-h-64 object-contain rounded-lg"
                          />
                        </div>
                      )}
                    </div>

                    {/* 5. EN BAS DE L'IMAGE : Design exact de la maquette (Ligne 1: Contacter / Ouvrir / J'aime / Partager — Ligne 2: Terminé / Modifier / Supprimer) */}
                    {(() => {
                      const canContact =
                        Boolean(user) &&
                        user?.id !== req.authorId &&
                        req.status !== "CLOSED" &&
                        req.status !== "COMPLETED";
                      const canManage =
                        Boolean(user) && (user?.id === req.authorId || Boolean(user?.isAdmin));

                      return (
                        <div className="pt-2.5 space-y-2.5">
                          {/* Ligne 1 : Contacter TOUJOURS ENTIER (sans troncature) + Ouvrir + J'aime + Partager */}
                          <div className="flex items-stretch gap-1.5 w-full">
                            {canContact && (
                              <Link
                                href={`/messages?peerId=${req.authorId}`}
                                prefetch={false}
                                onClick={(e) => e.stopPropagation()}
                                className="btn-modern btn-sheen shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1 rounded-2xl bg-[#0b6b2e] hover:bg-[#095926] text-white font-extrabold text-[11px] sm:text-xs px-2.5 sm:px-3.5 py-2.5 shadow-[0_6px_14px_-5px_rgba(11,107,46,0.5),inset_0_1px_0_rgba(255,255,255,0.22)]"
                              >
                                <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                                <span>Contacter</span>
                              </Link>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDetail(req);
                              }}
                              className="btn-modern flex-1 min-w-0 inline-flex items-center justify-center gap-1 rounded-2xl bg-[#e5faec] hover:bg-[#d5f5e0] text-[#0b5d2a] font-extrabold text-[10px] sm:text-xs px-1.5 sm:px-3 py-2.5 whitespace-nowrap"
                            >
                              <ExternalLink className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#0b6b2e] shrink-0" />
                              <span>Ouvrir</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleToggleLike(e, req)}
                              className={`btn-modern flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 rounded-2xl font-extrabold text-[10px] sm:text-xs px-1 py-1.5 leading-tight whitespace-nowrap ${
                                req.likedByMe
                                  ? "bg-[#fdecef] hover:bg-[#fbd5dc] text-[#b91c3c]"
                                  : "bg-[#e5faec] hover:bg-[#d5f5e0] text-[#0b5d2a]"
                              }`}
                              title={req.likedByMe ? "Retirer mon J'aime" : "Aimer cette publication"}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 ${
                                  req.likedByMe
                                    ? "fill-[#b91c3c] text-[#b91c3c]"
                                    : "fill-[#0b6b2e] text-[#0b6b2e]"
                                }`}
                              />
                              <span>J&apos;aime {req.likesCount ?? 0}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleShareWhatsApp(e, req)}
                              className="btn-modern flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 rounded-2xl bg-[#e5faec] hover:bg-[#d5f5e0] text-[#0b5d2a] font-extrabold text-[10px] sm:text-xs px-1 py-1.5 leading-tight whitespace-nowrap"
                              title="Partager sur WhatsApp"
                            >
                              <Share2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#0b6b2e] shrink-0" />
                              <span>Partager</span>
                            </button>
                          </div>

                          {/* Fine ligne séparatrice + Ligne 2 : UNIQUEMENT pour l'auteur ou l'Administrateur */}
                          {canManage && (
                            <>
                              <div className="border-t border-slate-200/80" />
                              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 w-full">
                                <button
                                  type="button"
                                  disabled={togglingStatusId === req.id}
                                  onClick={(e) => handleToggleStatus(e, req)}
                                  className="btn-modern inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#e5faec] hover:bg-[#d5f5e0] text-[#0b5d2a] font-extrabold text-[10px] sm:text-xs px-2 py-2 min-w-0"
                                  title={
                                    req.status === "CLOSED"
                                      ? "Réouvrir cette publication"
                                      : "Marquer comme Terminé / Pourvu"
                                  }
                                >
                                  <span className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-[#149644] text-white shrink-0">
                                    {req.status === "CLOSED" ? (
                                      <RotateCcw className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                                    ) : (
                                      <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 stroke-[3]" />
                                    )}
                                  </span>
                                  <span className="truncate">
                                    {req.status === "CLOSED" ? "Réouvrir" : "Terminé"}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => openEditForm(req, e)}
                                  className="btn-modern inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white hover:bg-emerald-50 border-[1.5px] border-[#0b6b2e] text-[#0b5d2a] font-extrabold text-[10px] sm:text-xs px-2 py-2 min-w-0"
                                  title="Modifier la publication"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-[#0b6b2e] shrink-0" />
                                  <span className="truncate">Modifier</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={deletingId === req.id}
                                  onClick={(e) => handleDeleteRequest(e, req)}
                                  className="btn-modern inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#fdecef] hover:bg-[#fbd5dc] text-[#b91c3c] font-extrabold text-[10px] sm:text-xs px-2 py-2 min-w-0"
                                  title="Supprimer la publication"
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-[#b91c3c] shrink-0" />
                                  <span className="truncate">
                                    {deletingId === req.id ? "..." : "Supprimer"}
                                  </span>
                                </button>
                              </div>
                            </>
                          )}

                          {/* Liste horizontale cliquable des noms de ceux qui ont aimé */}
                          {req.likedBy && req.likedBy.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLikersModalItem(req);
                              }}
                              className="w-full flex items-center gap-1.5 rounded-xl bg-slate-50 hover:bg-rose-50/70 border border-slate-200/70 hover:border-rose-200 px-2.5 py-1.5 text-left text-[11px] text-slate-600 transition overflow-hidden"
                              title="Cliquez pour voir toute la liste des personnes qui ont aimé"
                            >
                              <Heart className="h-3 w-3 fill-rose-500 text-rose-500 shrink-0" />
                              <span className="truncate">
                                Aimé par{" "}
                                <strong className="text-slate-900">
                                  {req.likedBy
                                    .slice(0, 3)
                                    .map((l) => l.fullName)
                                    .join(", ")}
                                </strong>
                                {req.likedBy.length > 3
                                  ? ` et ${req.likedBy.length - 3} autre${
                                      req.likedBy.length - 3 > 1 ? "s" : ""
                                    }`
                                  : ""}
                              </span>
                              <span className="ml-auto text-[10px] font-extrabold text-brand-700 shrink-0 whitespace-nowrap">
                                Tout voir
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setLimit((prev) => Math.min(150, prev + 40))}
                  className="btn-modern btn-glass btn-outline-ink rounded-full px-5 py-2.5 text-xs sm:text-sm font-extrabold disabled:opacity-60"
                >
                  {loading ? "Chargement..." : "Charger plus d'annonces"}
                </button>
              </div>
            )}
            </>
          )}
        </>
      )}

      {/* Modal Liste complète des personnes qui ont aimé cette publication */}
      {likersModalItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLikersModalItem(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-5 border border-slate-200 shadow-2xl space-y-3 animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-[#fdecef] text-[#b91c3c] flex items-center justify-center shrink-0">
                  <Heart className="h-4.5 w-4.5 fill-[#b91c3c]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    J&apos;aime ({likersModalItem.likedBy?.length ?? 0})
                  </h2>
                  <p className="text-xs text-slate-500 truncate">{likersModalItem.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLikersModalItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {(likersModalItem.likedBy || []).map((liker) => (
                <Link
                  key={liker.id}
                  href={`/utilisateurs/${liker.id}`}
                  prefetch={false}
                  onClick={() => setLikersModalItem(null)}
                  className="flex items-center justify-between gap-3 py-2.5 px-2 rounded-xl hover:bg-emerald-50/70 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={liker.avatarUrl || ""}
                      alt={liker.fullName}
                      className="h-9 w-9 rounded-full object-cover ring-2 ring-emerald-100 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        {liker.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{liker.city}</p>
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#e5faec] text-[#0b5d2a] font-bold text-[11px] px-2.5 py-1 shrink-0">
                    Voir profil
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OffresPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Chargement des offres et besoins...</div>}>
      <OffresContent />
    </Suspense>
  );
}
