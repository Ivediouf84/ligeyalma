"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Trash2, ShieldAlert, CheckCircle2, Mail, Phone, ArrowLeft } from "lucide-react";
import { useAuth } from "@/components/AuthContext";

export default function SuppressionComptePage() {
  const { user } = useAuth();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (confirmText.trim().toUpperCase() !== "SUPPRIMER") {
      setError("Veuillez saisir le mot SUPPRIMER en majuscules pour confirmer.");
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmText: confirmText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Impossible de supprimer le compte.");
        return;
      }
      setDeleted(true);
      setTimeout(() => {
        window.location.assign("/");
      }, 2000);
    } catch {
      setError("Erreur réseau lors de la suppression.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto my-6 space-y-5">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" /> Retour à l&apos;accueil
      </Link>

      <div className="rounded-2xl bg-white p-6 sm:p-8 border border-slate-200/80 shadow-card space-y-5">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Suppression de compte et des données — Ligéyalma
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Conformité Google Play &amp; Commission de Protection des Données Personnelles (CDP Sénégal)
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-700 leading-relaxed">
          <p className="font-extrabold text-slate-900">Données supprimées définitivement :</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Votre identité, numéro de téléphone, photo de profil et localisation GPS.</li>
            <li>Votre profil Talent et/ou Recruteur, vos compétences et photos de réalisations.</li>
            <li>Vos offres, besoins, devis, messages privés, favoris et codes de réinitialisation.</li>
          </ul>
          <p className="pt-1 text-slate-600">
            <strong>Délai de suppression :</strong> immédiat depuis votre espace connecté, ou sous{" "}
            <strong>48 heures maximum</strong> par demande email/WhatsApp. Aucune donnée personnelle
            n&apos;est conservée après suppression.
          </p>
        </div>

        {deleted ? (
          <div className="rounded-xl bg-emerald-50 border border-brand-200 p-4 text-sm font-bold text-brand-900 flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-brand-600 shrink-0" />
            <span>Votre compte et toutes vos données ont été supprimés définitivement.</span>
          </div>
        ) : user && !user.isAdmin ? (
          <form onSubmit={handleDelete} className="space-y-3.5 border-t border-slate-100 pt-4">
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-900 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                Action irréversible pour le compte <strong>{user.fullName}</strong> (
                {user.phone || user.email}).
              </span>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tapez <span className="font-mono text-rose-700">SUPPRIMER</span> pour confirmer *
              </label>
              <input
                required
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="SUPPRIMER"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-rose-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={deleting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-extrabold text-sm px-5 py-3 shadow-sm transition"
            >
              <Trash2 className="h-4 w-4" />
              <span>{deleting ? "Suppression en cours..." : "Supprimer définitivement mon compte"}</span>
            </button>
          </form>
        ) : (
          <div className="space-y-3 border-t border-slate-100 pt-4 text-xs text-slate-700">
            <p className="font-bold text-slate-900">Comment supprimer votre compte Ligéyalma ?</p>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>
                <strong>Dans l&apos;application :</strong> connectez-vous puis allez dans{" "}
                <strong>Mon profil → Supprimer mon compte</strong> (suppression immédiate).
              </li>
              <li>
                <strong>Sans accès à votre compte :</strong> contactez l&apos;exploitant{" "}
                <strong>INFORMATIQUE SERVICE SENEGAL (I2S)</strong> en indiquant votre numéro de
                téléphone inscrit :
              </li>
            </ol>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href="mailto:ngalagne84@gmail.com?subject=Demande%20de%20suppression%20de%20compte%20Lig%C3%A9yalma"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 font-bold text-slate-800"
              >
                <Mail className="h-3.5 w-3.5 text-brand-600" />
                <span>ngalagne84@gmail.com</span>
              </a>
              <a
                href="https://wa.me/221782124456?text=Bonjour%20Lig%C3%A9yalma%2C%20je%20souhaite%20supprimer%20mon%20compte."
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white px-3.5 py-2 font-bold"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>+221 78 212 44 56 (WhatsApp)</span>
              </a>
            </div>
            {!user && (
              <div className="pt-2">
                <Link
                  href="/connexion"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5"
                >
                  Se connecter pour supprimer immédiatement →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
