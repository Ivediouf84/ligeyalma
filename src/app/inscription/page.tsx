"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { SENEGAL_HIERARCHY } from "@/lib/senegal-geo";
import { useAuth } from "@/components/AuthContext";

export default function InscriptionPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [role, setRole] = useState<"BOTH" | "TALENT" | "RECRUITER">("BOTH");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [region, setRegion] = useState(SENEGAL_HIERARCHY[0].name);
  const [department, setDepartment] = useState("");
  const [commune, setCommune] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    const regionObj =
      SENEGAL_HIERARCHY.find((r) => r.name === region) || SENEGAL_HIERARCHY[0];

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          password,
          confirmPassword,
          role,
          region: regionObj.name,
          department: department.trim(),
          city: commune.trim(),
          neighborhood: commune.trim(),
          lat: regionObj.lat,
          lng: regionObj.lng,
          jobTitle: jobTitle.trim(),
          companyName: companyName.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Erreur lors de l'inscription");
        return;
      }
      await refreshUser();
      window.location.assign("/carte-talents");
    } catch {
      setError("Erreur réseau lors de la création du compte. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto mt-3 rounded-2xl bg-white p-6 sm:p-8 border border-slate-200/80 shadow-card space-y-5">
      <div className="flex flex-col items-center text-center">
        <BrandLogo />
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">
          Créer mon compte Ligéyalma
        </h1>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Role Choice + Double-Role Warning */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              {
                id: "BOTH",
                label: "Talent & Recruteur",
                sub: "Recommandé • Faire les deux",
              },
              {
                id: "TALENT",
                label: "Talent uniquement",
                sub: "Vendre ses services seulement",
              },
              {
                id: "RECRUITER",
                label: "Recruteur uniquement",
                sub: "Chercher un service seulement",
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRole(opt.id as "BOTH" | "TALENT" | "RECRUITER")}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  role === opt.id
                    ? opt.id === "BOTH"
                      ? "bg-brand-600 text-white border-brand-600 shadow-sm"
                      : "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <p className="text-xs font-extrabold">{opt.label}</p>
                <p
                  className={`text-[10px] mt-0.5 ${
                    role === opt.id ? "text-white/85" : "text-slate-500"
                  }`}
                >
                  {opt.sub}
                </p>
              </button>
            ))}
          </div>

          <div
            className={`rounded-xl p-3 text-xs leading-relaxed border ${
              role === "BOTH"
                ? "bg-emerald-50 border-brand-200 text-brand-900"
                : "bg-amber-50 border-amber-300 text-amber-950"
            }`}
          >
            {role === "BOTH" ? (
              <p>
                <strong>Recommandé :</strong> vous pourrez chercher un prestataire quand vous avez
                un besoin <strong>ET</strong> vendre vos compétences/services pour gagner de
                l&apos;argent.
              </p>
            ) : role === "TALENT" ? (
              <p>
                <strong>Attention :</strong> en choisissant <strong>Talent uniquement</strong>, vous
                ne pourrez pas publier d&apos;offres ni de besoins.{" "}
                <strong>Mieux vaut choisir « Talent &amp; Recruteur »</strong> pour faire les deux.
              </p>
            ) : (
              <p>
                <strong>Attention :</strong> en choisissant <strong>Recruteur uniquement</strong>,
                vous ne pourrez pas vendre vos services ni postuler.{" "}
                <strong>Mieux vaut choisir « Talent &amp; Recruteur »</strong> pour faire les deux.
              </p>
            )}
          </div>
        </div>

        {/* Exact fields — free text for Département, Commune, Métier */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Prénom *</label>
            <input
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Ex: Moussa"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nom *</label>
            <input
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Ex: Diouf"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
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
            <label className="block text-xs font-bold text-slate-700 mb-1">Mot de passe *</label>
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 caractères"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Confirmer le mot de passe *
            </label>
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Répétez le mot de passe"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Région *</label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            >
              {SENEGAL_HIERARCHY.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Département *</label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Ex: Dakar, Pikine, Mbour, Mbacké..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Commune *</label>
            <input
              type="text"
              required
              value={commune}
              onChange={(e) => setCommune(e.target.value)}
              placeholder="Ex: Médina, Parcelles Assainies, Saly..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Métier *</label>
            <input
              type="text"
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Ex: Plombier, Coiffeuse, Développeur..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nom de l&apos;entreprise{" "}
              <span className="font-normal text-slate-400">(facultatif)</span>
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Laissez vide si vous êtes un particulier"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm py-3 shadow-glow"
        >
          <UserPlus className="h-4 w-4" />
          <span>{loading ? "Création du compte..." : "Créer mon compte Ligéyalma"}</span>
        </button>
      </form>

      <p className="text-center text-xs text-slate-500">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-bold text-brand-600 hover:underline">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
