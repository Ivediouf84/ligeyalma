"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  KeyRound,
  Phone,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowLeft,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/components/AuthContext";

export default function MotDePasseOubliePage() {
  const { refreshUser } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [supportWhatsappUrl, setSupportWhatsappUrl] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Impossible de générer le code.");
        return;
      }
      if (data.canonicalPhone) setPhone(data.canonicalPhone);
      setSupportWhatsappUrl(data.supportWhatsappUrl || null);
      setInfoMsg(
        data.message ||
          "Demande enregistrée ! Recevez votre code à 6 chiffres gratuitement sur WhatsApp."
      );
      setStep(2);
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (newPassword !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone.trim(),
          code: code.trim(),
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Code invalide ou expiré.");
        return;
      }
      await refreshUser();
      window.location.assign(data.user?.isAdmin ? "/admin" : "/carte-talents");
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-6 rounded-2xl bg-white p-6 sm:p-8 border border-slate-200/80 shadow-card space-y-5">
      <div className="flex flex-col items-center text-center">
        <BrandLogo />
        <div className="mt-4 h-11 w-11 rounded-2xl bg-emerald-50 border border-brand-200 text-brand-700 flex items-center justify-center">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">
          Mot de passe oublié ?
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          {step === 1
            ? "Entrez votre numéro de téléphone pour recevoir gratuitement votre code à 6 chiffres."
            : "Entrez le code à 6 chiffres reçu et choisissez votre nouveau mot de passe."}
        </p>
      </div>

      {/* Stepper indicator */}
      <div className="flex items-center justify-center gap-2 text-[11px] font-bold">
        <span
          className={`rounded-full px-3 py-1 ${
            step === 1 ? "bg-brand-600 text-white" : "bg-emerald-50 text-brand-700"
          }`}
        >
          1. Numéro
        </span>
        <span className="text-slate-300">→</span>
        <span
          className={`rounded-full px-3 py-1 ${
            step === 2 ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"
          }`}
        >
          2. Code &amp; Nouveau mot de passe
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {infoMsg && (
        <div className="rounded-xl bg-emerald-50 border border-brand-200 px-3.5 py-3 text-xs font-semibold text-brand-900 space-y-2.5">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
          {supportWhatsappUrl && (
            <a
              href={supportWhatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-extrabold text-xs px-4 py-2.5 shadow-sm transition"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Recevoir mon code gratuitement sur WhatsApp</span>
            </a>
          )}
        </div>
      )}

      {step === 1 ? (
        <form onSubmit={handleRequestCode} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Numéro de téléphone *
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+221 77 123 45 67"
                className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm py-3 shadow-glow transition"
          >
            <KeyRound className="h-4 w-4" />
            <span>{loading ? "Génération du code..." : "Recevoir mon code gratuit"}</span>
          </button>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full text-center text-xs font-bold text-brand-700 hover:underline"
          >
            J&apos;ai déjà mon code à 6 chiffres →
          </button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Numéro de téléphone *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+221 77 123 45 67"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Code reçu (6 chiffres) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={6}
              pattern="\d{6}"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="Ex: 482915"
              className="w-full rounded-xl border border-brand-300 bg-emerald-50/40 px-3.5 py-2.5 text-center text-lg font-extrabold tracking-[0.35em] text-slate-900 focus:border-brand-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nouveau mot de passe *
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={72}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 caractères"
                className="w-full rounded-xl border border-slate-200 pl-3.5 pr-10 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((v) => !v)}
                aria-label={showNewPassword ? "Masquer le mot de passe" : "Voir le mot de passe"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Confirmer le nouveau mot de passe *
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={72}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Répétez le nouveau mot de passe"
                className="w-full rounded-xl border border-slate-200 pl-3.5 pr-10 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={
                  showConfirmPassword ? "Masquer la confirmation" : "Voir la confirmation"
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm py-3 shadow-glow transition"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {loading
                ? "Vérification en cours..."
                : "Valider le code et entrer dans l'application"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStep(1);
              setError(null);
            }}
            className="w-full text-center text-xs font-bold text-slate-500 hover:text-brand-700"
          >
            ← Redemander un code pour un autre numéro
          </button>
        </form>
      )}

      <div className="pt-2 border-t border-slate-100 text-center">
        <Link
          href="/connexion"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Retour à la connexion</span>
        </Link>
      </div>
    </div>
  );
}
