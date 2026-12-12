"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, Sparkles, Eye, EyeOff, KeyRound } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/components/AuthContext";

export default function ConnexionPage() {
  const router = useRouter();
  const { user, refreshUser, loginDemo } = useAuth();

  // Barrier: an already-connected member is immediately sent back inside the app
  useEffect(() => {
    if (user) {
      router.replace(user.isAdmin ? "/admin" : "/carte-talents");
    }
  }, [user, router]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Connexion impossible");
      return;
    }
    await refreshUser();
    const params = new URLSearchParams(window.location.search);
    const nextParam = params.get("next");
    const safeNext =
      nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
        ? nextParam
        : null;
    window.location.assign(safeNext || (data.user?.isAdmin ? "/admin" : "/carte-talents"));
  };

  const quickLogin = async (demoEmail: string) => {
    setLoading(true);
    const ok = await loginDemo(demoEmail);
    setLoading(false);
    if (ok) router.push("/carte-talents");
  };

  return (
    <div className="max-w-md mx-auto mt-6 rounded-2xl bg-white p-6 sm:p-8 border border-slate-200/80 shadow-card space-y-6">
      <div className="flex flex-col items-center text-center">
        <BrandLogo />
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">Connexion à votre compte</h1>
        <p className="mt-1 text-xs text-slate-500">
          Accédez à la carte géolocalisée, vos messages et vos offres &amp; besoins
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Numéro de téléphone ou Email
          </label>
          <input
            type="text"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="+221 77 123 45 67 ou email"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Mot de passe</label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 pl-3.5 pr-10 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Masquer le mot de passe" : "Voir le mot de passe"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="btn-modern btn-primary w-full inline-flex items-center justify-center gap-2 rounded-2xl disabled:opacity-55 font-extrabold text-sm py-3.5"
        >
          <LogIn className="h-4 w-4" />
          <span>{loading ? "Connexion..." : "Se connecter"}</span>
        </button>

        {/* Lien Mot de passe oublié en bas du formulaire */}
        <div className="text-center pt-1">
          <Link
            href="/mot-de-passe-oublie"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Mot de passe oublié ? Recevoir un code</span>
          </Link>
        </div>
      </form>

      {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
        <div className="border-t border-slate-100 pt-4 space-y-2">
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-brand-600" />
            Comptes démo locaux (mode développement uniquement)
          </p>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => quickLogin("aminata.diop.talent@ligeyalma.sn")}
              className="rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 px-3.5 py-2 text-left text-xs font-bold text-amber-900 transition"
            >
              Aminata Diop — Plan Gratuit (10 messages, 10 publications, 10 devis)
            </button>
            <button
              type="button"
              onClick={() => quickLogin("ibou.diouf@ligeyalma.sn")}
              className="rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 px-3.5 py-2 text-left text-xs font-bold text-brand-800 transition"
            >
              Ibou Diouf — Pass Travailleur 1 000 F (Illimité, Dakar Plateau)
            </button>
            <button
              type="button"
              onClick={() => quickLogin("mamadou.ndiaye@senemploi.sn")}
              className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-left text-xs font-bold text-slate-700 transition"
            >
              Mamadou Ndiaye — Pass Entreprise 5 000 F (Senemploi SA)
            </button>
          </div>
        </div>
      )}

      <p className="text-center text-xs text-slate-500">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-bold text-brand-600 hover:underline">
          Créer un compte gratuitement
        </Link>
      </p>
    </div>
  );
}
