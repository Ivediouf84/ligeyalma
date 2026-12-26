"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Receipt,
  Lock,
} from "lucide-react";
import { LIGEYALMA_PLANS, formatFCFA } from "@/lib/senegal";
import { useAuth } from "@/components/AuthContext";

interface PaymentRecord {
  id: string;
  reference: string;
  planCode: string;
  planLabel: string;
  amountFcfa: number;
  provider: string;
  phone: string;
  status: string;
  createdAt: string;
}

const PROVIDERS = [
  {
    id: "SASPAY" as const,
    label: "SasPay (Wave & Orange Money Auto)",
    desc: "Activation automatique instantanée du Pass",
  },
  { id: "WAVE" as const, label: "Wave Sénégal (Direct)", desc: "Transfert avec validation manuelle" },
  { id: "ORANGE_MONEY" as const, label: "Orange Money (Direct)", desc: "Code #144# / validation manuelle" },
  { id: "YAS_FREE" as const, label: "Yas / Free Money", desc: "Paiement mobile Sénégal" },
  { id: "PAYTECH_FREE_API" as const, label: "PayTech (API)", desc: "Passerelle Sénégal alternative" },
];

type PaymentProviderId = (typeof PROVIDERS)[number]["id"];

type PlanCodeType = "TALENT_1000" | "PARTICULIER_1000" | "PASS_2000_5M" | "ENTREPRISE_5000";

function PaiementContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get("plan") as PlanCodeType | null;
  const returnStatus = searchParams.get("status");
  const returnRef = searchParams.get("ref");

  const { user, refreshUser } = useAuth();
  const [planCode, setPlanCode] = useState<PlanCodeType>(
    initialCode && LIGEYALMA_PLANS.some((p) => p.code === initialCode)
      ? initialCode
      : "TALENT_1000"
  );
  const [provider, setProvider] = useState<PaymentProviderId>("SASPAY");
  const [phone, setPhone] = useState("+221 77 ");
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);
  const [history, setHistory] = useState<PaymentRecord[]>([]);

  const selectedPlan = LIGEYALMA_PLANS.find((p) => p.code === planCode) || LIGEYALMA_PLANS[0];
  const userId = user?.id ?? null;
  const userPhone = user?.phone ?? null;

  const loadHistory = useCallback(async () => {
    if (!userId) return [];
    const res = await fetch("/api/payments", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const list = (data.payments || []) as PaymentRecord[];
      setHistory(list);
      return list;
    }
    return [] as PaymentRecord[];
  }, [userId]);

  useEffect(() => {
    if (userPhone) setPhone(userPhone);
  }, [userPhone]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!userId || returnStatus !== "success") return;

    let cancelled = false;
    let attempts = 0;

    const checkConfirmation = async () => {
      const list = await loadHistory();
      if (cancelled) return;

      const matched = returnRef
        ? list.find((item) => item.reference === returnRef)
        : list[0];

      if (matched) {
        setReceipt(matched);
        if (matched.status === "COMPLETED") {
          await refreshUser();
          return;
        }
      }

      attempts += 1;
      if (attempts < 4 && !cancelled) {
        setTimeout(() => {
          void checkConfirmation();
        }, 2500);
      }
    };

    void checkConfirmation();
    return () => {
      cancelled = true;
    };
  }, [userId, returnStatus, returnRef, loadHistory, refreshUser]);

  if (user?.isAdmin) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-3xl bg-white p-8 border border-brand-200 shadow-card text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Compte Administrateur</h1>
        <p className="text-sm text-slate-600">
          Aucun paiement requis pour un compte Administrateur.
        </p>
        <Link
          href="/admin"
          className="btn-modern inline-block rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-5 py-2.5 shadow-sm"
        >
          Retour à l&apos;Administration
        </Link>
      </div>
    );
  }

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPaying(true);

    if (!user) {
      setPaying(false);
      setError("Veuillez vous connecter ou créer un compte avant de payer.");
      return;
    }

    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        planCode,
        provider,
        phone,
      }),
    });
    const data = await res.json();
    setPaying(false);

    if (!res.ok) {
      setError(data.error || "Erreur lors du paiement");
      return;
    }

    if (data.checkoutUrl) {
      window.location.assign(data.checkoutUrl);
      return;
    }

    setReceipt(data.payment);
    await refreshUser();
    await loadHistory();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5 py-2">
      <Link
        href="/abonnement"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Retour aux 4 plans</span>
      </Link>

      {receipt ? (
        <div className="rounded-2xl bg-white p-7 border-2 border-brand-500 shadow-card text-center space-y-4">
          <div className="h-14 w-14 rounded-full bg-emerald-100 text-brand-600 flex items-center justify-center mx-auto">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {receipt.status === "COMPLETED"
              ? "Paiement confirmé !"
              : "Demande de paiement enregistrée"}
          </h1>
          <p className="text-sm text-slate-600">
            {receipt.status === "COMPLETED" ? (
              <>
                Votre forfait <strong className="text-brand-700">{receipt.planLabel}</strong> (
                <strong>{formatFCFA(receipt.amountFcfa)}</strong>) est désormais actif en illimité.
              </>
            ) : (
              <>
                Votre demande pour <strong className="text-brand-700">{receipt.planLabel}</strong> (
                <strong>{formatFCFA(receipt.amountFcfa)}</strong>) est en statut{" "}
                <strong className="text-amber-700">En attente de validation</strong>. Votre forfait
                sera activé dès réception de la confirmation Mobile Money / Administrateur (référence{" "}
                <strong>{receipt.reference}</strong>).
              </>
            )}
          </p>

          <div className="max-w-md mx-auto rounded-xl bg-slate-50 border border-slate-200 p-4 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Référence reçu</span>
              <strong className="font-mono text-slate-900">{receipt.reference}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Moyen de paiement</span>
              <strong className="text-slate-900">{receipt.provider}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Numéro</span>
              <strong className="text-slate-900">{receipt.phone}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Montant à régler</span>
              <strong className="text-brand-700">{formatFCFA(receipt.amountFcfa)}</strong>
            </div>
            {receipt.status !== "COMPLETED" && (
              <div className="pt-2 mt-2 border-t border-slate-200 text-slate-700 leading-relaxed">
                <p className="font-extrabold text-slate-900">
                  Finaliser votre transfert Wave / Orange Money :
                </p>
                <p className="mt-0.5">
                  Envoyez <strong>{formatFCFA(receipt.amountFcfa)}</strong> au{" "}
                  <strong className="text-brand-700">+221 78 212 44 56</strong> (INFORMATIQUE
                  SERVICE SENEGAL) avec la référence{" "}
                  <strong className="font-mono">{receipt.reference}</strong> pour activation rapide.
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/carte-talents"
              className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-6 py-3 shadow-glow"
            >
              Aller sur la carte des talents
            </Link>
            <Link
              href="/messages"
              className="rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm px-5 py-3"
            >
              Ouvrir mes messages
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Payment Form */}
          <form
            onSubmit={handlePay}
            className="lg:col-span-7 rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-5"
          >
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Finaliser votre paiement</h1>
              <p className="text-xs text-slate-500 mt-1">
                Paiement sécurisé Wave &amp; Orange Money via SasPay avec activation automatique
              </p>
            </div>

            {returnStatus === "cancel" && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-amber-800">
                Paiement annulé. Aucun montant n&apos;a été débité — vous pouvez réessayer à tout
                moment.
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                {error}
              </div>
            )}

            {/* Plan Switcher — quick 1 000 F / mois & 2 000 F / 5 mois selection */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Forfait sélectionné
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPlanCode("TALENT_1000")}
                  className={`rounded-xl p-2.5 text-left border transition ${
                    planCode === "TALENT_1000" || planCode === "PARTICULIER_1000"
                      ? "bg-emerald-50 border-brand-600 ring-1 ring-brand-500/30"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <p className="text-xs font-black text-slate-900">1 000 FCFA / mois</p>
                  <p className="text-[10px] text-slate-500">Abonnement mensuel</p>
                </button>
                <button
                  type="button"
                  onClick={() => setPlanCode("PASS_2000_5M")}
                  className={`rounded-xl p-2.5 text-left border transition ${
                    planCode === "PASS_2000_5M"
                      ? "bg-emerald-50 border-brand-600 ring-1 ring-brand-500/30"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <p className="text-xs font-black text-brand-700">2 000 FCFA / 5 mois</p>
                  <p className="text-[10px] text-slate-500">Offre longue durée</p>
                </button>
              </div>
              <select
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value as PlanCodeType)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none"
              >
                {LIGEYALMA_PLANS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} — {p.badge} {p.periodLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Mobile Money Operator */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                <Smartphone className="h-4 w-4 text-brand-600" />
                <span>Opérateur de paiement mobile</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProvider(p.id)}
                    className={`rounded-xl p-3 text-left border transition ${
                      provider === p.id
                        ? "bg-brand-50 border-brand-500 ring-1 ring-brand-500/30"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <p className="text-xs font-extrabold text-slate-900">{p.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{p.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Phone Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Numéro de téléphone Sénégal (Wave / Orange Money / Yas) *
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+221 77 123 45 67"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-semibold focus:border-brand-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={paying}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm py-3.5 shadow-glow transition"
            >
              <Lock className="h-4 w-4" />
              <span>
                {paying
                  ? "Traitement du paiement..."
                  : `Payer ${formatFCFA(selectedPlan.priceFcfa)} maintenant`}
              </span>
            </button>
          </form>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5 rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
              Récapitulatif de la commande
            </p>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">{selectedPlan.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{selectedPlan.audience}</p>
            </div>

            <div className="border-y border-slate-100 py-3 flex items-baseline justify-between">
              <span className="text-xs font-bold text-slate-600">Total à payer</span>
              <span className="text-2xl font-extrabold text-brand-700">
                {formatFCFA(selectedPlan.priceFcfa)}
              </span>
            </div>

            <ul className="space-y-2">
              {selectedPlan.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Payment History */}
      {history.length > 0 && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Receipt className="h-4.5 w-4.5 text-brand-600" />
            Mes reçus de paiement ({history.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase">
                  <th className="py-2 pr-3">Référence</th>
                  <th className="py-2 pr-3">Forfait</th>
                  <th className="py-2 pr-3">Opérateur</th>
                  <th className="py-2 pr-3">Montant</th>
                  <th className="py-2">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2 pr-3 font-mono font-bold text-slate-700">{h.reference}</td>
                    <td className="py-2 pr-3 font-semibold text-slate-900">{h.planLabel}</td>
                    <td className="py-2 pr-3 text-slate-600">{h.provider}</td>
                    <td className="py-2 pr-3 font-extrabold text-brand-700">
                      {formatFCFA(h.amountFcfa)}
                    </td>
                    <td className="py-2">
                      <span
                        className={`rounded-full font-bold px-2.5 py-0.5 ${
                          h.status === "COMPLETED"
                            ? "bg-emerald-50 text-brand-700"
                            : h.status === "FAILED"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {h.status === "COMPLETED"
                          ? "Validé"
                          : h.status === "FAILED"
                          ? "Échoué"
                          : "En attente"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaiementPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Chargement du paiement...</div>}>
      <PaiementContent />
    </Suspense>
  );
}
