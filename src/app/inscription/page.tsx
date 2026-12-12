"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus, Eye, EyeOff, Check, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { SENEGAL_HIERARCHY } from "@/lib/senegal-geo";
import { ALL_TRADES } from "@/lib/trades";
import { classifyRoleFromJob } from "@/lib/role-classifier";
import { useAuth } from "@/components/AuthContext";

export default function InscriptionPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  // Barrier: an already-connected member never stays on /inscription
  useEffect(() => {
    if (user) {
      router.replace(user.isAdmin ? "/admin" : "/carte-talents");
    }
  }, [user, router]);

  const [role, setRole] = useState<"BOTH" | "TALENT" | "RECRUITER">("BOTH");
  const [roleManuallyChosen, setRoleManuallyChosen] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [region, setRegion] = useState(SENEGAL_HIERARCHY[0].name);
  const [department, setDepartment] = useState("");
  const [commune, setCommune] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Formule automatique de classification Recruteur vs Talent selon le métier saisi
  const classification = useMemo(
    () => classifyRoleFromJob(jobTitle, companyName),
    [jobTitle, companyName]
  );

  const handleSelectRole = (nextRole: "BOTH" | "TALENT" | "RECRUITER") => {
    setRole(nextRole);
    setRoleManuallyChosen(true);
  };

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
      window.location.assign(role === "RECRUITER" ? "/carte-recruteurs" : "/carte-talents");
    } catch {
      setError("Erreur réseau lors de la création du compte. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  const roleOptions: {
    id: "BOTH" | "TALENT" | "RECRUITER";
    label: string;
    badge?: string;
    sub: string;
  }[] = [
    {
      id: "BOTH",
      label: "Talent & Recruteur (Les deux)",
      badge: "Recommandé",
      sub: "Proposer mes services ET chercher des prestataires",
    },
    {
      id: "TALENT",
      label: "Talent",
      sub: "Apparaître sur la Carte des Talents et vendre mes services",
    },
    {
      id: "RECRUITER",
      label: "Recruteur",
      sub: "Apparaître sur la Carte des Recruteurs et trouver des pros",
    },
  ];

  return (
    <div className="max-w-2xl mx-auto mt-3 rounded-2xl bg-white p-5 sm:p-8 border border-slate-200/80 shadow-card space-y-5">
      <div className="flex flex-col items-center text-center">
        <BrandLogo />
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">
          Créer mon compte Ligéyalma
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Inscription gratuite • 14 régions du Sénégal • 171 métiers
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Choix du statut par cases à cocher */}
        <div className="space-y-2.5">
          <label className="block text-xs font-extrabold text-slate-800">
            Choisissez votre statut en cochant votre choix *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {roleOptions.map((opt) => {
              const checked = role === opt.id;
              return (
                <label
                  key={opt.id}
                  onClick={() => handleSelectRole(opt.id)}
                  className={`relative flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition select-none ${
                    checked
                      ? opt.id === "BOTH"
                        ? "bg-emerald-50/90 border-brand-600 ring-2 ring-brand-500/25 shadow-xs"
                        : "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleSelectRole(opt.id)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0 transition ${
                      checked
                        ? opt.id === "BOTH"
                          ? "bg-brand-600 border-brand-600 text-white"
                          : "bg-emerald-500 border-emerald-500 text-white"
                        : "bg-white border-slate-300"
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-xs font-extrabold leading-tight ${
                          checked && opt.id !== "BOTH" ? "text-white" : "text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </span>
                      {opt.badge && (
                        <span className="rounded-full bg-brand-600 text-white px-2 py-0.5 text-[10px] font-extrabold">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] mt-1 leading-snug ${
                        checked && opt.id !== "BOTH" ? "text-slate-200" : "text-slate-500"
                      }`}
                    >
                      {opt.sub}
                    </p>
                  </div>
                </label>
              );
            })}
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
                <strong>Recommandé :</strong> vous apparaissez comme <strong>Talent</strong> et
                comme <strong>Recruteur</strong>, et vous pouvez librement publier des offres, des
                besoins ou proposer vos services.
              </p>
            ) : role === "TALENT" ? (
              <p>
                <strong>Statut Talent sélectionné :</strong> votre profil sera affiché sur la{" "}
                <strong>Carte des Talents</strong> (et vous pourrez toujours publier une offre ou un
                besoin). <strong>Astuce :</strong> cochez « Les deux » pour apparaître aussi côté
                Recruteurs.
              </p>
            ) : (
              <p>
                <strong>Statut Recruteur sélectionné :</strong> votre profil sera affiché sur la{" "}
                <strong>Carte des Recruteurs</strong> (et vous pourrez publier des offres et des
                besoins). <strong>Astuce :</strong> cochez « Les deux » pour vendre aussi vos
                services.
              </p>
            )}
          </div>
        </div>

        {/* Champs d'inscription */}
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
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 caractères"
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

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Confirmer le mot de passe *
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={72}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Répétez le mot de passe"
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
              list="ligeyalma-trades-list"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Ex: Plombier, Coiffeuse, Recruteur, Gérant..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
            <datalist id="ligeyalma-trades-list">
              {ALL_TRADES.map((t) => (
                <option key={t} value={t} />
              ))}
              <option value="Gérant d'entreprise" />
              <option value="Directeur / Chef d'entreprise" />
              <option value="Responsable RH" />
              <option value="Particulier / Client" />
            </datalist>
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

          {/* Détection automatique Recruteur vs Talent à partir du métier */}
          {jobTitle.trim().length >= 3 && (
            <div className="sm:col-span-2 rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2 min-w-0">
                <Sparkles className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                <p className="text-sky-950 leading-snug">
                  <strong>Détection selon le métier :</strong> {classification.reason}
                </p>
              </div>
              {classification.suggestedRole !== role && (
                <button
                  type="button"
                  onClick={() => handleSelectRole(classification.suggestedRole)}
                  className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] px-3 py-1.5 shrink-0 transition"
                >
                  Appliquer « {classification.label} »
                </button>
              )}
              {!roleManuallyChosen && role === "BOTH" && classification.suggestedRole !== "BOTH" && (
                <span className="text-[11px] font-semibold text-sky-700">
                  (« Les deux » reste coché par défaut)
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-modern btn-primary w-full inline-flex items-center justify-center gap-2 rounded-2xl disabled:opacity-55 font-extrabold text-sm py-3.5"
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
