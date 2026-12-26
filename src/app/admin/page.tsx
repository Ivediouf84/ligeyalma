"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Users,
  Wallet,
  Briefcase,
  MessageSquare,
  Star,
  Sliders,
  Lock,
  CheckCircle2,
  Ban,
  Trash2,
  RefreshCw,
  Save,
  AlertTriangle,
  MapPin,
  Layers,
  Receipt,
  Search,
  Power,
  KeyRound,
  MessageCircle,
  Flag,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { formatFCFA } from "@/lib/senegal";

interface AdminOverview {
  totalUsers: number;
  onlineUsers: number;
  verifiedUsers: number;
  suspendedUsers: number;
  bothRoleUsers: number;
  talentOnlyUsers: number;
  recruiterOnlyUsers: number;
  freePlanUsers: number;
  paidPlanUsers: number;
  totalRequests: number;
  openRequests: number;
  totalProposals: number;
  totalMessages: number;
  totalReviews: number;
  totalFavorites: number;
  totalRevenueFcfa: number;
  completedPaymentsCount: number;
}

interface AdminSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistrations: boolean;
  requireGpsForOnline: boolean;
  globalAnnouncement: string;
  freeMaxMessages: number;
  freeMaxPublications: number;
  freeMaxProposals: number;
  freeMaxFavorites: number;
  priceTalentFcfa: number;
  priceParticulierFcfa: number;
  priceEntrepriseFcfa: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl?: string | null;
  role: string;
  plan: string;
  region: string;
  city: string;
  isOnline: boolean;
  isVerified: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  createdAt: string;
  talentProfile?: { title: string; category: string } | null;
  recruiterProfile?: { companyName: string } | null;
  _count: {
    serviceRequests: number;
    proposals: number;
    sentMessages: number;
    payments: number;
  };
}

interface AdminRequestRow {
  id: string;
  kind?: string;
  title: string;
  category: string;
  region: string;
  city: string;
  budgetMin: number;
  budgetMax: number;
  status: string;
  createdAt: string;
  author: { id: string; fullName: string; phone: string | null };
  _count: { proposals: number };
}

interface AdminPaymentRow {
  id: string;
  reference: string;
  planCode: string;
  planLabel: string;
  amountFcfa: number;
  provider: string;
  phone: string;
  status: string;
  createdAt: string;
  user: { id: string; fullName: string; phone: string | null; region: string };
}

interface AdminResetCodeRow {
  id: string;
  phone: string;
  code: string;
  attempts: number;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
  user: { id: string; fullName: string; phone: string | null; region: string };
}

interface AdminReportRow {
  id: string;
  reason: string;
  details: string;
  status: string;
  createdAt: string;
  reporter: { id: string; fullName: string; phone: string | null };
  request: {
    id: string;
    kind: string;
    title: string;
    status: string;
    author: { id: string; fullName: string; phone: string | null };
  };
}

interface AdminUserReportRow {
  id: string;
  reason: string;
  details: string;
  status: string;
  createdAt: string;
  reporter: { id: string; fullName: string; phone: string | null };
  reportedUser: {
    id: string;
    fullName: string;
    phone: string | null;
    city: string;
    isSuspended: boolean;
  };
}

interface AdminData {
  overview: AdminOverview;
  usersByRegion: { region: string; count: number }[];
  talentsByDomain: { domain: string; count: number }[];
  revenueByProvider: { provider: string; amount: number }[];
  revenueByPlan: { planCode: string; amount: number }[];
  settings: AdminSettings;
  users: AdminUserRow[];
  requests: AdminRequestRow[];
  payments: AdminPaymentRow[];
  passwordResetCodes?: AdminResetCodeRow[];
  reports?: AdminReportRow[];
  userReports?: AdminUserReportRow[];
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"stats" | "levers" | "users" | "requests" | "payments" | "resetCodes" | "reports">("stats");
  const [settingsForm, setSettingsForm] = useState<AdminSettings | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (res.ok) {
        const json: AdminData = await res.json();
        setData(json);
        setSettingsForm(json.settings);
      } else {
        setData(null);
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user?.isAdmin) {
      loadAdmin();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, loadAdmin]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSaving(true);
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "settings", data: settingsForm }),
    });
    setSaving(false);
    if (res.ok) {
      showToast("Leviers et paramètres globaux enregistrés et appliqués en direct !");
      await loadAdmin();
    }
  };

  const patchEntity = async (
    type: "user" | "request" | "payment" | "report" | "userReport",
    id: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id, data: payload }),
    });
    if (res.ok) {
      showToast(successMsg);
      await loadAdmin();
    } else {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || "Erreur lors de la mise à jour");
    }
  };

  const deleteEntity = async (type: "user" | "request", id: string, label: string) => {
    if (!confirm(`Confirmer la suppression définitive de : ${label} ?`)) return;
    const res = await fetch(`/api/admin?type=${type}&id=${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Suppression effectuée.");
      await loadAdmin();
    }
  };

  // Strict guard: invisible / blocked for everyone except Admin
  if (authLoading || loading) {
    return (
      <div className="max-w-5xl mx-auto p-10 text-center text-sm font-semibold text-slate-500">
        Vérification des droits administrateur...
      </div>
    );
  }

  if (!user || !user.isAdmin || !data) {
    return (
      <div className="max-w-md mx-auto mt-14 rounded-2xl bg-white p-8 border border-rose-200 shadow-card text-center space-y-4">
        <div className="h-14 w-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">Accès strictement réservé</h1>
        <p className="text-xs text-slate-600 leading-relaxed">
          Cet espace d&apos;administration est visible et accessible uniquement par
          l&apos;administrateur Ligéyalma.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Link
            href="/connexion"
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5"
          >
            Connexion Administrateur
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-slate-200 text-slate-700 text-xs font-bold px-4 py-2.5"
          >
            Retour accueil
          </Link>
        </div>
      </div>
    );
  }

  const {
    overview,
    usersByRegion,
    talentsByDomain,
    revenueByProvider,
    users,
    requests,
    payments,
    passwordResetCodes = [],
    reports = [],
    userReports = [],
  } = data;

  const activeResetCodesCount = passwordResetCodes.filter(
    (c) => !c.usedAt && new Date(c.expiresAt).getTime() > Date.now()
  ).length;
  const openReportsCount =
    reports.filter((r) => r.status === "OPEN").length +
    userReports.filter((r) => r.status === "OPEN").length;
  const totalReportsCount = reports.length + userReports.length;

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.region.toLowerCase().includes(q) ||
      (u.talentProfile?.title || "").toLowerCase().includes(q)
    );
  });

  const maxRegion = Math.max(1, ...usersByRegion.map((r) => r.count));
  const maxDomain = Math.max(1, ...talentsByDomain.map((d) => d.count));

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Admin Hero Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#041a0e] via-[#07331a] to-[#128a3d] p-5 text-white shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-6 w-6 text-emerald-300" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Centre de Contrôle Super-Administrateur
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              Administration Ligéyalma Sénégal
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {settingsForm?.maintenanceMode && (
            <span className="rounded-full bg-rose-500 px-3 py-1 text-xs font-extrabold text-white flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" /> Maintenance ON
            </span>
          )}
          <button
            onClick={loadAdmin}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 px-3.5 py-2 text-xs font-bold text-white transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Actualiser</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-brand-300 px-4 py-3 text-xs font-extrabold text-brand-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-brand-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl bg-white p-2 border border-slate-200/80 shadow-card">
        {[
          { id: "stats", label: "Statistiques", icon: Layers },
          { id: "levers", label: "Leviers & Contrôle global", icon: Sliders },
          { id: "users", label: `Utilisateurs (${users.length})`, icon: Users },
          { id: "requests", label: `Offres & Besoins (${requests.length})`, icon: Briefcase },
          { id: "payments", label: `Paiements FCFA (${payments.length})`, icon: Receipt },
          {
            id: "resetCodes",
            label: `Codes MDP (${activeResetCodesCount > 0 ? `${activeResetCodesCount} actifs` : passwordResetCodes.length})`,
            icon: KeyRound,
          },
          {
            id: "reports",
            label: `Signalements (${openReportsCount > 0 ? `${openReportsCount} ouverts` : totalReportsCount})`,
            icon: Flag,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: FULL STATISTICS */}
      {tab === "stats" && (
        <div className="space-y-5">
          {/* Top KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Revenus encaissés</span>
                <Wallet className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-brand-700">
                {formatFCFA(overview.totalRevenueFcfa)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {overview.completedPaymentsCount} paiements validés • {overview.paidPlanUsers} comptes payants
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Utilisateurs inscrits</span>
                <Users className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{overview.totalUsers}</p>
              <p className="mt-1 text-[11px] text-slate-500">
                <strong className="text-brand-700">{overview.onlineUsers} disponibles GPS</strong> •{" "}
                {overview.suspendedUsers} suspendus
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Offres &amp; Devis</span>
                <Briefcase className="h-5 w-5 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {overview.totalRequests}{" "}
                <span className="text-sm font-bold text-slate-400">
                  / {overview.totalProposals} devis
                </span>
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {overview.openRequests} besoins ouverts actuellement
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Activité &amp; Engagement</span>
                <MessageSquare className="h-5 w-5 text-sky-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {overview.totalMessages} msgs
              </p>
              <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-2">
                <span className="flex items-center gap-0.5">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {overview.totalReviews} avis
                </span>
                <span>• {overview.totalFavorites} favoris</span>
              </p>
            </div>
          </div>

          {/* Role & Plan Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-2.5">
              <h3 className="text-sm font-extrabold text-slate-900">Répartition par rôle</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Talent &amp; Recruteur (Les deux)</span>
                  <strong className="text-brand-700">{overview.bothRoleUsers}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Talent uniquement</span>
                  <strong className="text-slate-900">{overview.talentOnlyUsers}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Recruteur uniquement</span>
                  <strong className="text-slate-900">{overview.recruiterOnlyUsers}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-2.5">
              <h3 className="text-sm font-extrabold text-slate-900">Conversion Gratuit → Payant</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Comptes Plan Gratuit</span>
                  <strong className="text-slate-900">{overview.freePlanUsers}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Comptes Payants (1 000 F / 5 000 F)</span>
                  <strong className="text-brand-700">{overview.paidPlanUsers}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Taux de conversion</span>
                  <strong className="text-brand-700">
                    {overview.totalUsers > 0
                      ? Math.round((overview.paidPlanUsers / overview.totalUsers) * 100)
                      : 0}
                    %
                  </strong>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-2.5">
              <h3 className="text-sm font-extrabold text-slate-900">Revenus par opérateur</h3>
              <div className="space-y-2 text-xs">
                {revenueByProvider.length === 0 ? (
                  <p className="text-slate-400">Aucune transaction encore</p>
                ) : (
                  revenueByProvider.map((r) => (
                    <div key={r.provider} className="flex justify-between">
                      <span className="text-slate-600">{r.provider}</span>
                      <strong className="text-brand-700">{formatFCFA(r.amount)}</strong>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Regions & Domains Bar Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-600" />
                Utilisateurs par Région du Sénégal
              </h3>
              <div className="space-y-2.5">
                {usersByRegion.map((r) => (
                  <div key={r.region} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{r.region}</span>
                      <strong className="text-slate-900">{r.count}</strong>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-600"
                        style={{ width: `${Math.round((r.count / maxRegion) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Layers className="h-4 w-4 text-brand-600" />
                Talents par Domaine d&apos;activité
              </h3>
              <div className="space-y-2.5">
                {talentsByDomain.map((d) => (
                  <div key={d.domain} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700 truncate pr-2">{d.domain}</span>
                      <strong className="text-slate-900">{d.count}</strong>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.round((d.count / maxDomain) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CONTROL LEVERS & GLOBAL SETTINGS */}
      {tab === "levers" && settingsForm && (
        <form onSubmit={saveSettings} className="space-y-5">
          {/* Master Switches */}
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Power className="h-5 w-5 text-brand-600" />
              Interrupteurs de contrôle en temps réel
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 cursor-pointer hover:border-rose-300">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">Mode Maintenance</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Verrouille l&apos;app pour tous sauf l&apos;administrateur.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.maintenanceMode}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, maintenanceMode: e.target.checked })
                  }
                  className="h-5 w-5 accent-rose-600 mt-0.5"
                />
              </label>

              <label className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 cursor-pointer hover:border-brand-300">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">Inscriptions ouvertes</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Autoriser ou bloquer la création de nouveaux comptes.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.allowRegistrations}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, allowRegistrations: e.target.checked })
                  }
                  className="h-5 w-5 accent-brand-600 mt-0.5"
                />
              </label>

              <label className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 cursor-pointer hover:border-brand-300">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">GPS obligatoire</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Imposer le GPS pour activer le statut Disponible (Vert).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.requireGpsForOnline}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, requireGpsForOnline: e.target.checked })
                  }
                  className="h-5 w-5 accent-brand-600 mt-0.5"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bannière d&apos;annonce globale (laisser vide pour masquer)
                </label>
                <input
                  value={settingsForm.globalAnnouncement}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, globalAnnouncement: e.target.value })
                  }
                  placeholder="Ex: Bienvenue sur Ligéyalma Sénégal ! Paiement Wave activé."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Message affiché en Mode Maintenance
                </label>
                <input
                  value={settingsForm.maintenanceMessage}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, maintenanceMessage: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Quotas & Pricing Levers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4">
              <h2 className="text-base font-extrabold text-slate-900">
                Quotas du Plan Gratuit (appliqués en direct)
              </h2>
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Messages gratuits
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.freeMaxMessages}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeMaxMessages: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Publications gratuites
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.freeMaxPublications}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeMaxPublications: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Devis gratuits
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.freeMaxProposals}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeMaxProposals: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Favoris gratuits
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.freeMaxFavorites}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeMaxFavorites: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4">
              <h2 className="text-base font-extrabold text-slate-900">
                Tarifs des Pass (FCFA — appliqués aux paiements)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Chercheur de travail
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={settingsForm.priceTalentFcfa}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        priceTalentFcfa: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Particulier</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={settingsForm.priceParticulierFcfa}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        priceParticulierFcfa: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Entreprise</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={settingsForm.priceEntrepriseFcfa}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        priceEntrepriseFcfa: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm px-6 py-3 shadow-glow"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "Application..." : "Appliquer tous les leviers"}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: USER CONTROL & MODERATION */}
      {tab === "users" && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-slate-900">
              Gestion des utilisateurs ({filteredUsers.length})
            </h2>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Rechercher nom, téléphone, région, métier..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                  <th className="py-2.5 pr-3">Utilisateur</th>
                  <th className="py-2.5 pr-3">Région / Ville</th>
                  <th className="py-2.5 pr-3">Rôle</th>
                  <th className="py-2.5 pr-3">Forfait</th>
                  <th className="py-2.5 pr-3">Statut</th>
                  <th className="py-2.5">Actions rapides</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className={u.isSuspended ? "bg-rose-50/60" : ""}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.fullName}
                            loading="lazy"
                            decoding="async"
                            className="h-9 w-9 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-full bg-brand-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                            {u.fullName
                              .split(/\s+/)
                              .map((p) => p[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-extrabold text-slate-900 flex items-center gap-1">
                            {u.fullName}
                            {u.isAdmin && (
                              <span className="rounded bg-slate-900 text-emerald-300 px-1.5 py-0.5 text-[9px]">
                                ADMIN
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {u.phone || u.email} • {u.talentProfile?.title || u.recruiterProfile?.companyName || "Membre"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 pr-3 text-slate-600">
                      {u.region}
                      <span className="block text-[10px] text-slate-400">{u.city}</span>
                    </td>

                    <td className="py-3 pr-3">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          patchEntity("user", u.id, { role: e.target.value }, `Rôle de ${u.fullName} mis à jour.`)
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="BOTH">Les deux</option>
                        <option value="TALENT">Talent</option>
                        <option value="RECRUITER">Recruteur</option>
                      </select>
                    </td>

                    <td className="py-3 pr-3">
                      <select
                        value={u.plan}
                        onChange={(e) =>
                          patchEntity("user", u.id, { plan: e.target.value }, `Forfait de ${u.fullName} mis à jour.`)
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="FREE">Gratuit</option>
                        <option value="TALENT_1000">Travailleur 1 000 F</option>
                        <option value="PARTICULIER_1000">Particulier 1 000 F</option>
                        <option value="PASS_2000_5M">Pass 5 mois 2 000 F</option>
                        <option value="ENTREPRISE_5000">Entreprise 5 000 F</option>
                      </select>
                    </td>

                    <td className="py-3 pr-3">
                      <div className="flex flex-col gap-1">
                        <span
                          className={`inline-block w-fit rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            u.isSuspended
                              ? "bg-rose-100 text-rose-700"
                              : u.isOnline
                              ? "bg-emerald-100 text-brand-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {u.isSuspended ? "Suspendu" : u.isOnline ? "Disponible" : "Indisponible"}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {u._count.sentMessages} msgs • {u._count.serviceRequests} offres
                        </span>
                      </div>
                    </td>

                    <td className="py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            patchEntity(
                              "user",
                              u.id,
                              { isVerified: !u.isVerified },
                              u.isVerified ? "Badge vérifié retiré." : "Utilisateur vérifié !"
                            )
                          }
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold border ${
                            u.isVerified
                              ? "bg-brand-50 border-brand-300 text-brand-700"
                              : "bg-white border-slate-200 text-slate-500"
                          }`}
                          title="Basculer badge vérifié"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>

                        {!u.isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                patchEntity(
                                  "user",
                                  u.id,
                                  { isSuspended: !u.isSuspended },
                                  u.isSuspended ? "Compte réactivé." : "Compte suspendu."
                                )
                              }
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold border ${
                                u.isSuspended
                                  ? "bg-emerald-50 border-brand-300 text-brand-700"
                                  : "bg-amber-50 border-amber-300 text-amber-700"
                              }`}
                              title={u.isSuspended ? "Réactiver" : "Suspendre"}
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteEntity("user", u.id, u.fullName)}
                              className="rounded-lg px-2 py-1 text-[11px] font-bold border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                              title="Supprimer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: SERVICE REQUESTS MODERATION */}
      {tab === "requests" && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            Modération des Offres &amp; Besoins ({requests.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                  <th className="py-2.5 pr-3">Titre &amp; Domaine</th>
                  <th className="py-2.5 pr-3">Auteur</th>
                  <th className="py-2.5 pr-3">Localité</th>
                  <th className="py-2.5 pr-3">Budget FCFA</th>
                  <th className="py-2.5 pr-3">Statut</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            r.kind === "OFFRE"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-brand-800"
                          }`}
                        >
                          {r.kind === "OFFRE" ? "OFFRE" : "BESOIN"}
                        </span>
                        <p className="font-extrabold text-slate-900">{r.title}</p>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {r.category} • {r._count.proposals} devis
                      </p>
                    </td>
                    <td className="py-3 pr-3 text-slate-700 font-semibold">{r.author.fullName}</td>
                    <td className="py-3 pr-3 text-slate-600">
                      {r.region}, {r.city}
                    </td>
                    <td className="py-3 pr-3 font-extrabold text-brand-700">
                      {formatFCFA(r.budgetMin)} – {formatFCFA(r.budgetMax)}
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        value={r.status}
                        onChange={(e) =>
                          patchEntity("request", r.id, { status: e.target.value }, "Statut de l'offre mis à jour.")
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="OPEN">Ouverte</option>
                        <option value="IN_PROGRESS">En cours</option>
                        <option value="COMPLETED">Terminée</option>
                        <option value="CLOSED">Clôturée</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => deleteEntity("request", r.id, r.title)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1 text-[11px] font-bold"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PAYMENTS & REVENUE */}
      {tab === "payments" && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">
              Toutes les transactions Mobile Money ({payments.length})
            </h2>
            <span className="rounded-full bg-emerald-50 border border-brand-200 px-3 py-1 text-xs font-extrabold text-brand-700">
              Total validé : {formatFCFA(overview.totalRevenueFcfa)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                  <th className="py-2.5 pr-3">Référence</th>
                  <th className="py-2.5 pr-3">Utilisateur</th>
                  <th className="py-2.5 pr-3">Forfait</th>
                  <th className="py-2.5 pr-3">Opérateur &amp; Tél</th>
                  <th className="py-2.5 pr-3">Montant</th>
                  <th className="py-2.5">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3 font-mono font-bold text-slate-700">{p.reference}</td>
                    <td className="py-3 pr-3 font-semibold text-slate-900">
                      {p.user.fullName}
                      <span className="block text-[10px] text-slate-400">{p.user.region}</span>
                    </td>
                    <td className="py-3 pr-3 text-slate-700">{p.planLabel}</td>
                    <td className="py-3 pr-3 text-slate-600">
                      {p.provider} • {p.phone}
                    </td>
                    <td className="py-3 pr-3 font-extrabold text-brand-700">
                      {formatFCFA(p.amountFcfa)}
                    </td>
                    <td className="py-3">
                      <select
                        value={p.status}
                        onChange={(e) =>
                          patchEntity("payment", p.id, { status: e.target.value }, "Statut du paiement mis à jour.")
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="COMPLETED">Validé</option>
                        <option value="PENDING">En attente</option>
                        <option value="REFUNDED">Remboursé</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: CODES MOT DE PASSE OUBLIÉ (ENVOI GRATUIT WHATSAPP 1-CLIC) */}
      {tab === "resetCodes" && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <KeyRound className="h-4.5 w-4.5 text-brand-600" />
                <span>Codes « Mot de passe oublié » (100 % gratuit via WhatsApp)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lorsqu&apos;un utilisateur oublie son mot de passe, envoyez-lui son code à 6 chiffres en
                1 clic sur WhatsApp.
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 border border-brand-200 px-3 py-1 text-xs font-extrabold text-brand-700">
              {activeResetCodesCount} code{activeResetCodesCount > 1 ? "s" : ""} actif
              {activeResetCodesCount > 1 ? "s" : ""}
            </span>
          </div>

          {passwordResetCodes.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4">
              Aucune demande de réinitialisation de mot de passe pour le moment.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                    <th className="py-2.5 pr-3">Utilisateur</th>
                    <th className="py-2.5 pr-3">Téléphone</th>
                    <th className="py-2.5 pr-3">Code 6 chiffres</th>
                    <th className="py-2.5 pr-3">Statut</th>
                    <th className="py-2.5">Envoi gratuit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {passwordResetCodes.map((c) => {
                    const isUsed = Boolean(c.usedAt);
                    const isExpired = !isUsed && new Date(c.expiresAt).getTime() <= Date.now();
                    const isActive = !isUsed && !isExpired;
                    const waDigits = (c.phone || c.user.phone || "").replace(/\D/g, "");
                    const waText = `Bonjour ${c.user.fullName}, voici votre code Ligéyalma pour entrer dans l'application et modifier votre mot de passe : ${c.code} (valable 15 minutes).`;
                    const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(waText)}`;
                    return (
                      <tr key={c.id}>
                        <td className="py-3 pr-3 font-bold text-slate-900">
                          {c.user.fullName}
                          <span className="block text-[10px] font-normal text-slate-400">
                            {c.user.region}
                          </span>
                        </td>
                        <td className="py-3 pr-3 font-semibold text-slate-700">{c.phone}</td>
                        <td className="py-3 pr-3">
                          <span className="inline-block rounded-lg bg-slate-900 text-emerald-300 font-mono font-extrabold tracking-widest px-3 py-1 text-sm">
                            {c.code}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              isActive
                                ? "bg-emerald-100 text-brand-800"
                                : isUsed
                                ? "bg-slate-100 text-slate-600"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {isActive ? "Actif" : isUsed ? "Utilisé" : "Expiré"}
                          </span>
                        </td>
                        <td className="py-3">
                          {isActive && waDigits ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-white font-extrabold text-[11px] px-3 py-1.5 shadow-xs transition"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>Envoyer sur WhatsApp</span>
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* TAB 7 : SIGNALEMENTS DE PROFILS & PUBLICATIONS */}
      {tab === "reports" && (
        <div className="space-y-4">
          {/* Signalements de profils */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Flag className="h-4.5 w-4.5 text-rose-600" />
                <span>Signalements de profils ({userReports.length})</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Profils signalés depuis les fiches membres : consultez, suspendez ou classez le
                signalement.
              </p>
            </div>

            {userReports.length === 0 ? (
              <p className="text-xs text-slate-500 py-5 text-center">
                Aucun profil signalé pour le moment.
              </p>
            ) : (
              <div className="space-y-3">
                {userReports.map((rep) => (
                  <div
                    key={rep.id}
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      rep.status === "OPEN"
                        ? "bg-rose-50/50 border-rose-200"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          rep.status === "OPEN"
                            ? "bg-rose-600 text-white"
                            : rep.status === "RESOLVED"
                            ? "bg-emerald-100 text-brand-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {rep.status === "OPEN"
                          ? "À traiter"
                          : rep.status === "RESOLVED"
                          ? "Résolu"
                          : "Ignoré"}
                      </span>
                      {rep.reportedUser.isSuspended && (
                        <span className="rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10px] font-bold">
                          Compte suspendu
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">
                        {new Date(rep.createdAt).toLocaleString("fr-SN")}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-slate-900">
                      Profil signalé : {rep.reportedUser.fullName} ({rep.reportedUser.phone || "—"}{" "}
                      • {rep.reportedUser.city})
                    </p>
                    <p className="text-xs text-slate-600">
                      Signalé par <strong>{rep.reporter.fullName}</strong> (
                      {rep.reporter.phone || "—"})
                    </p>
                    <div className="rounded-xl bg-white border border-slate-200/80 p-3 text-xs space-y-1">
                      <p className="font-extrabold text-rose-700">Motif(s) : {rep.reason}</p>
                      {rep.details && <p className="text-slate-700">{rep.details}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href={`/utilisateurs/${rep.reportedUser.id}`}
                        className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs px-3 py-1.5"
                      >
                        Voir profil
                      </Link>
                      {!rep.reportedUser.isSuspended && (
                        <button
                          type="button"
                          onClick={() =>
                            patchEntity(
                              "user",
                              rep.reportedUser.id,
                              { isSuspended: true },
                              `Compte ${rep.reportedUser.fullName} suspendu.`
                            )
                          }
                          className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3 py-1.5"
                        >
                          Suspendre le compte
                        </button>
                      )}
                      {rep.status === "OPEN" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity(
                                "userReport",
                                rep.id,
                                { status: "RESOLVED" },
                                "Signalement marqué comme résolu."
                              )
                            }
                            className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-3 py-1.5"
                          >
                            Marquer résolu
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity(
                                "userReport",
                                rep.id,
                                { status: "DISMISSED" },
                                "Signalement classé sans suite."
                              )
                            }
                            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs px-3 py-1.5"
                          >
                            Ignorer
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {reports.length > 0 && (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Flag className="h-4.5 w-4.5 text-amber-600" />
                    <span>Anciens signalements d&apos;offres &amp; besoins ({reports.length})</span>
                  </h2>
                </div>
              </div>
              <div className="space-y-3">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      rep.status === "OPEN"
                        ? "bg-rose-50/50 border-rose-200"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              rep.status === "OPEN"
                                ? "bg-rose-600 text-white"
                                : rep.status === "RESOLVED"
                                ? "bg-emerald-100 text-brand-800"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {rep.status === "OPEN"
                              ? "À traiter"
                              : rep.status === "RESOLVED"
                              ? "Résolu"
                              : "Ignoré"}
                          </span>
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {rep.request.kind} • {rep.request.status}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(rep.createdAt).toLocaleString("fr-SN")}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-extrabold text-slate-900">
                          {rep.request.title}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Publié par <strong>{rep.request.author.fullName}</strong> (
                          {rep.request.author.phone || "—"}) • Signalé par{" "}
                          <strong>{rep.reporter.fullName}</strong> ({rep.reporter.phone || "—"})
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-slate-200/80 p-3 text-xs space-y-1">
                      <p className="font-extrabold text-rose-700">Motif(s) : {rep.reason}</p>
                      {rep.details && <p className="text-slate-700">{rep.details}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          patchEntity(
                            "request",
                            rep.request.id,
                            { status: "CLOSED" },
                            "Publication clôturée."
                          )
                        }
                        className="rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs px-3 py-1.5"
                      >
                        Clôturer l&apos;annonce
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          deleteEntity("request", rep.request.id, rep.request.title)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3 py-1.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Supprimer l&apos;annonce</span>
                      </button>
                      {rep.status === "OPEN" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity(
                                "report",
                                rep.id,
                                { status: "RESOLVED" },
                                "Signalement marqué comme résolu."
                              )
                            }
                            className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-3 py-1.5"
                          >
                            Marquer résolu
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity(
                                "report",
                                rep.id,
                                { status: "DISMISSED" },
                                "Signalement classé sans suite."
                              )
                            }
                            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs px-3 py-1.5"
                          >
                            Ignorer
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
