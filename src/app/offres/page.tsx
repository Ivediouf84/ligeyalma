"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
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
} from "lucide-react";
import {
  JOB_CATEGORIES,
  SENEGAL_LOCATIONS,
  RADIUS_OPTIONS,
  formatFCFA,
} from "@/lib/senegal";
import { formatDistanceKm } from "@/lib/geo";
import { useAuth } from "@/components/AuthContext";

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

interface RequestItem {
  id: string;
  authorId: string;
  title: string;
  category: string;
  description: string;
  city: string;
  neighborhood: string;
  budgetMin: number;
  budgetMax: number;
  urgency: string;
  contractType: string;
  status: string;
  distanceKm: number;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    isVerified: boolean;
    recruiterProfile?: { companyName: string; companyType: string } | null;
  };
  proposals: ProposalItem[];
}

function OffresContent() {
  const searchParams = useSearchParams();
  const { user, loginDemo, refreshUser } = useAuth();

  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("Tous les domaines");
  const [locationId, setLocationId] = useState(SENEGAL_LOCATIONS[0]?.id || "");
  const [radiusKm, setRadiusKm] = useState(700);
  const [q, setQ] = useState("");
  const [showCreate, setShowCreate] = useState(searchParams.get("publier") === "1");
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("selected"));

  // Create form state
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

  // Proposal form state
  const [propPrice, setPropPrice] = useState("35000");
  const [propDelay, setPropDelay] = useState("Aujourd'hui / Demain");
  const [propMessage, setPropMessage] = useState("");
  const [sendingProp, setSendingProp] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    const loc = SENEGAL_LOCATIONS.find((l) => l.id === locationId) || SENEGAL_LOCATIONS[0];
    const params = new URLSearchParams({
      lat: String(loc.lat),
      lng: String(loc.lng),
      radiusKm: String(radiusKm),
      category,
    });
    if (q.trim()) params.set("q", q.trim());

    const res = await fetch(`/api/requests?${params.toString()}`, { cache: "no-store" });
    const data = await res.json();
    const list: RequestItem[] = data.requests || [];
    setRequests(list);
    setSelectedId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id || null));
    setLoading(false);
  }, [locationId, radiusKm, category, q]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const selectedRequest = requests.find((r) => r.id === selectedId) || null;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user) {
      setFeedback("Connectez-vous ou utilisez le compte démo pour publier.");
      return;
    }
    setSubmitting(true);
    const loc = SENEGAL_LOCATIONS.find((l) => l.id === newLocId) || SENEGAL_LOCATIONS[0];
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        category: newCategory,
        description,
        city: loc.city,
        neighborhood: loc.neighborhood,
        lat: loc.lat,
        lng: loc.lng,
        budgetMin: Number(budgetMin) || 10000,
        budgetMax: Number(budgetMax) || 30000,
        urgency,
        contractType,
      }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setFeedback(data.error || "Erreur lors de la publication");
      return;
    }
    setTitle("");
    setDescription("");
    setShowCreate(false);
    setFeedback("Votre besoin a été publié et géolocalisé sur Ligéyalma !");
    await loadRequests();
    if (data.request?.id) setSelectedId(data.request.id);
  };

  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    if (!user) {
      setFeedback("Connectez-vous ou cliquez sur Essayer Démo pour envoyer un devis.");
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
    setFeedback("Votre devis a été envoyé au client avec notification directe !");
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
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0e7a34] to-[#16a34a] p-5 text-white shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <Briefcase className="h-6 w-6" />
            Offres de missions &amp; Besoins au Sénégal
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-emerald-50">
            Publiez un besoin de service ou envoyez un devis FCFA aux clients autour de vous.
          </p>
        </div>
        {user?.role === "TALENT" ? (
          <span className="rounded-xl bg-white/15 border border-white/25 px-4 py-2.5 text-xs font-bold text-emerald-50 shrink-0">
            Compte Talent uniquement (envoi de devis activé)
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-brand-800 hover:bg-emerald-50 font-extrabold text-sm px-5 py-3 shadow-sm transition shrink-0"
          >
            <PlusCircle className="h-4 w-4 text-brand-600" />
            <span>{showCreate ? "Fermer le formulaire" : "Publier un besoin"}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="rounded-xl bg-brand-50 border border-brand-200 px-4 py-3 text-sm font-semibold text-brand-800 flex flex-wrap items-center justify-between gap-2">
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
            <button onClick={() => setFeedback(null)} className="text-brand-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Create Request Drawer */}
      {showCreate && (
        <form
          onSubmit={handlePublish}
          className="rounded-2xl bg-white p-5 border border-brand-200 shadow-card space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">
              Publier un nouveau besoin ou offre d&apos;emploi
            </h2>
            {!user && (
              <button
                type="button"
                onClick={() => loginDemo()}
                className="text-xs font-bold text-brand-600 hover:underline"
              >
                Utiliser le compte démo Ibou Diouf
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Titre du besoin *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Réparation fuite d'eau cuisine, Création site web..."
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
                  Budget min (FCFA)
                </label>
                <input
                  type="number"
                  min={1000}
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Budget max (FCFA)
                </label>
                <input
                  type="number"
                  min={1000}
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Urgence</label>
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
              <label className="block text-xs font-bold text-slate-700 mb-1">Type de mission</label>
              <select
                value={contractType}
                onChange={(e) => setContractType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                <option>Mission ponctuelle</option>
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
              placeholder="Décrivez précisément le travail attendu, les horaires souhaités et le matériel..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-6 py-2.5 shadow-sm"
            >
              {submitting ? "Publication..." : "Publier maintenant"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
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

      {/* Split Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-32 rounded-2xl bg-white animate-pulse" />
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center border border-slate-200">
              <p className="text-sm font-bold text-slate-700">Aucune offre trouvée dans ce rayon.</p>
            </div>
          ) : (
            requests.map((req) => {
              const active = req.id === selectedId;
              return (
                <div
                  key={req.id}
                  onClick={() => setSelectedId(req.id)}
                  className={`rounded-2xl p-4 border cursor-pointer transition ${
                    active
                      ? "bg-brand-50/60 border-brand-500 ring-1 ring-brand-500/30 shadow-sm"
                      : "bg-white border-slate-200/80 hover:border-brand-300 shadow-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      {req.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        req.status === "OPEN"
                          ? "bg-emerald-50 text-brand-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {req.status === "OPEN" ? req.urgency : "En cours"}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-extrabold text-slate-900">{req.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{req.description}</p>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="font-extrabold text-brand-700">
                      {formatFCFA(req.budgetMin)} – {formatFCFA(req.budgetMax)}
                    </span>
                    <span className="text-slate-500 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {req.city}, {req.neighborhood} ({formatDistanceKm(req.distanceKm)})
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detail + Devis */}
        <div className="lg:col-span-7">
          {selectedRequest ? (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-brand-50 border border-brand-200 px-3 py-0.5 text-xs font-bold text-brand-700">
                      {selectedRequest.category}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
                      {selectedRequest.contractType}
                    </span>
                  </div>
                  <h2 className="mt-2 text-xl font-extrabold text-slate-900">
                    {selectedRequest.title}
                  </h2>
                </div>
              </div>

              {/* Author & Meta */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                <div className="flex items-center gap-3">
                  <img
                    src={selectedRequest.author.avatarUrl || ""}
                    alt={selectedRequest.author.fullName}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900 flex items-center gap-1">
                      {selectedRequest.author.recruiterProfile?.companyName ||
                        selectedRequest.author.fullName}
                      {selectedRequest.author.isVerified && (
                        <CheckCircle2 className="h-4 w-4 text-brand-600" />
                      )}
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {selectedRequest.city}, {selectedRequest.neighborhood}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-xs text-slate-500 flex items-center justify-end gap-1">
                    <Wallet className="h-3.5 w-3.5 text-brand-600" /> Budget estimé
                  </p>
                  <p className="text-base font-extrabold text-brand-700">
                    {formatFCFA(selectedRequest.budgetMin)} – {formatFCFA(selectedRequest.budgetMax)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Détails de la mission
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {selectedRequest.description}
                </p>
              </div>

              {/* Proposals List */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 mb-3">
                  <Users className="h-4 w-4 text-brand-600" />
                  Devis reçus ({selectedRequest.proposals.length})
                </h3>

                {selectedRequest.proposals.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    Aucun devis pour le moment. Soyez le premier prestataire à proposer vos services !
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

              {/* Send a Proposal Form (for non-authors, and not RECRUITER-only accounts) */}
              {user?.id !== selectedRequest.authorId && (
                user?.role === "RECRUITER" ? (
                  <div className="border-t border-slate-100 pt-4">
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-900">
                      Votre compte est configuré en <strong>Recruteur uniquement</strong> : vous ne
                      pouvez pas envoyer de devis en tant que travailleur.
                    </div>
                  </div>
                ) : (
                <form
                  onSubmit={handleSendProposal}
                  className="border-t border-slate-100 pt-4 space-y-3"
                >
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Envoyer mon devis / proposer mes services
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Votre tarif proposé (FCFA)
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
                    rows={3}
                    value={propMessage}
                    onChange={(e) => setPropMessage(e.target.value)}
                    placeholder="Expliquez votre expérience, ce qui est inclus dans le prix et comment vous pouvez intervenir rapidement..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sendingProp}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-5 py-2.5 shadow-sm"
                  >
                    <Send className="h-4 w-4" />
                    <span>{sendingProp ? "Envoi..." : "Envoyer mon devis"}</span>
                  </button>
                </form>
                )
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 border border-slate-200">
              Sélectionnez une offre à gauche pour consulter les détails et envoyer un devis.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OffresPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Chargement des offres...</div>}>
      <OffresContent />
    </Suspense>
  );
}
