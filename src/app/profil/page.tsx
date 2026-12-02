"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Save,
  LocateFixed,
  CheckCircle2,
  UserCircle,
  Briefcase,
  Send,
  PlusCircle,
  Clock,
  Lock,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { JOB_CATEGORIES, SENEGAL_LOCATIONS, formatFCFA } from "@/lib/senegal";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";

interface ProfileRequestItem {
  id: string;
  title: string;
  category: string;
  city: string;
  neighborhood: string;
  budgetMin: number;
  budgetMax: number;
  urgency: string;
  status: string;
  _count: { proposals: number };
}

interface ProfileProposalItem {
  id: string;
  proposedPrice: number;
  deliveryDelay: string;
  status: string;
  request: {
    id: string;
    title: string;
    category: string;
    city: string;
    neighborhood: string;
    status: string;
  };
}

export default function ProfilPage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [locationId, setLocationId] = useState(SENEGAL_LOCATIONS[0]?.id || "");
  const [lat, setLat] = useState(14.6752);
  const [lng, setLng] = useState(-17.4412);
  const [isOnline, setIsOnline] = useState(true);

  // Talent Profile fields
  const [jobTitle, setJobTitle] = useState("");
  const [category, setCategory] = useState("Bâtiment, Construction & BTP");
  const [skills, setSkills] = useState("");
  const [bio, setBio] = useState("");
  const [hourlyRate, setHourlyRate] = useState("0");
  const [radiusKm, setRadiusKm] = useState("15");
  const [availability, setAvailability] = useState("Disponible maintenant");

  // Profile mini-lists (offers/needs + sent proposals)
  const [myRequests, setMyRequests] = useState<ProfileRequestItem[]>([]);
  const [myProposals, setMyProposals] = useState<ProfileProposalItem[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoadingActivity(false);
      return;
    }
    setFullName(user.fullName);
    setPhone(user.phone || "");
    setLat(user.lat);
    setLng(user.lng);
    setIsOnline(user.isOnline);
    const matchedLoc = SENEGAL_LOCATIONS.find(
      (l) => l.city === user.city && l.neighborhood === user.neighborhood
    );
    if (matchedLoc) setLocationId(matchedLoc.id);

    if (user.talentProfile) {
      setJobTitle(user.talentProfile.title);
      setCategory(user.talentProfile.category);
      setSkills(user.talentProfile.skills);
      setBio(user.talentProfile.bio);
      setHourlyRate(String(user.talentProfile.hourlyRate));
      setRadiusKm(String(user.talentProfile.radiusKm));
      setAvailability(user.talentProfile.availability);
    }

    fetch("/api/profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setMyRequests(data.myRequests || []);
        setMyProposals(data.myProposals || []);
      })
      .catch(() => {})
      .finally(() => setLoadingActivity(false));
  }, [user]);

  const handleLocChange = (id: string) => {
    setLocationId(id);
    const loc = SENEGAL_LOCATIONS.find((l) => l.id === id);
    if (loc) {
      setLat(loc.lat);
      setLng(loc.lng);
    }
  };

  const detectGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(Math.round(pos.coords.latitude * 10000) / 10000);
      setLng(Math.round(pos.coords.longitude * 10000) / 10000);
      setSavedMsg("Coordonnées GPS détectées ! Pensez à enregistrer.");
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    const loc = SENEGAL_LOCATIONS.find((l) => l.id === locationId);
    const canBeTalent = user?.role !== "RECRUITER";
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        phone,
        city: loc?.city || user?.city || "Dakar",
        neighborhood: loc?.neighborhood || user?.neighborhood || "Plateau",
        lat,
        lng,
        isOnline,
        talentProfile:
          canBeTalent && jobTitle.trim()
            ? {
                title: jobTitle.trim(),
                category,
                skills,
                bio,
                hourlyRate: hourlyRate.trim() === "" ? 0 : Math.max(0, Number(hourlyRate) || 0),
                radiusKm: Number(radiusKm) || 15,
                availability,
              }
            : undefined,
      }),
    });
    setSaving(false);
    if (res.ok) {
      await refreshUser();
      setSavedMsg("Profil et position sur la carte mis à jour avec succès !");
    }
  };

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 shadow-card max-w-lg mx-auto mt-10">
        <UserCircle className="h-12 w-12 text-brand-600 mx-auto" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">Mon Profil Ligéyalma</h1>
        <p className="mt-2 text-sm text-slate-600">
          Connectez-vous pour gérer votre statut Disponible, vos offres/besoins et vos devis.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/connexion"
            className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-5 py-2.5 shadow-sm"
          >
            Se connecter
          </Link>
          <Link
            href="/inscription"
            className="rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm px-5 py-2.5"
          >
            Créer un compte
          </Link>
        </div>
      </div>
    );
  }

  const isRecruiterCapable = user.role === "RECRUITER" || user.role === "BOTH";
  const isTalentCapable = user.role === "TALENT" || user.role === "BOTH";
  const roleLabel =
    user.role === "BOTH"
      ? "Talent & Recruteur (Les deux)"
      : user.role === "TALENT"
      ? "Talent uniquement"
      : "Recruteur uniquement";

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header Identity */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={user.avatarUrl || ""}
            alt={user.fullName}
            className="h-14 w-14 rounded-2xl object-cover"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold text-slate-900">{user.fullName}</h1>
              <span className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                {roleLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {user.phone || user.email}
              {user.isAdmin ? (
                <> • <strong className="text-brand-700">Administrateur Ligéyalma</strong></>
              ) : (
                <> • Forfait <strong className="text-brand-700">{user.plan}</strong></>
              )}
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
            isOnline ? "bg-emerald-100 text-brand-800" : "bg-rose-100 text-rose-700"
          }`}
        >
          {isOnline ? "● Disponible" : "● Indisponible"}
        </span>
      </div>

      {/* Grand Bouton Disponible (Vert) / Indisponible (Rouge) avec GPS obligatoire */}
      <AvailabilityToggle
        isAvailable={isOnline}
        onStatusChanged={async (nextAvailable, newLat, newLng) => {
          setIsOnline(nextAvailable);
          if (typeof newLat === "number" && typeof newLng === "number") {
            setLat(newLat);
            setLng(newLng);
            setSavedMsg(
              `Statut passé à DISPONIBLE avec votre localisation GPS (${newLat}, ${newLng}) !`
            );
          } else {
            setSavedMsg("Statut passé à INDISPONIBLE.");
          }
          await refreshUser();
        }}
      />

      {savedMsg && (
        <div className="rounded-xl bg-emerald-50 border border-brand-200 px-4 py-3 text-sm font-bold text-brand-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-brand-600" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Compact Lists in Profile: Mes offres & besoins (Recruteur) + Mes devis & missions (Talent) */}
      <div
        className={`grid grid-cols-1 ${
          isRecruiterCapable && isTalentCapable ? "lg:grid-cols-2" : ""
        } gap-4`}
      >
        {/* Recruiter / Client Mini-List */}
        {isRecruiterCapable && (
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-brand-600" />
                <span>Mes offres &amp; besoins ({myRequests.length})</span>
              </h2>
              <Link
                href="/offres?publier=1"
                className="inline-flex items-center gap-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-bold px-2.5 py-1.5"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Publier</span>
              </Link>
            </div>

            {loadingActivity ? (
              <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
            ) : myRequests.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Vous n&apos;avez pas encore publié de besoin ou d&apos;offre.
              </p>
            ) : (
              <div className="space-y-2">
                {myRequests.map((req) => (
                  <Link
                    key={req.id}
                    href={`/offres?selected=${req.id}`}
                    className="block rounded-xl border border-slate-100 bg-slate-50/80 hover:border-brand-300 p-3 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                        {req.title}
                      </p>
                      <span className="rounded-full bg-emerald-50 text-brand-700 px-2 py-0.5 text-[10px] font-bold shrink-0">
                        {req._count.proposals} devis
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {req.city} • {req.urgency}
                      </span>
                      <strong className="text-brand-700">
                        {formatFCFA(req.budgetMin)} – {formatFCFA(req.budgetMax)}
                      </strong>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Talent / Job Seeker Mini-List */}
        {isTalentCapable && (
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Send className="h-4 w-4 text-brand-600" />
                <span>Mes devis &amp; offres visées ({myProposals.length})</span>
              </h2>
              <Link
                href="/offres"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-2.5 py-1.5"
              >
                <span>Trouver des missions →</span>
              </Link>
            </div>

            {loadingActivity ? (
              <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
            ) : myProposals.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Vous n&apos;avez pas encore envoyé de devis. Parcourez les offres pour gagner des
                missions !
              </p>
            ) : (
              <div className="space-y-2">
                {myProposals.map((p) => (
                  <Link
                    key={p.id}
                    href={`/offres?selected=${p.request.id}`}
                    className="block rounded-xl border border-slate-100 bg-slate-50/80 hover:border-brand-300 p-3 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                        {p.request.title}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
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
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {p.deliveryDelay} • {p.request.city}
                      </span>
                      <strong className="text-brand-700">{formatFCFA(p.proposedPrice)}</strong>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Form */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <MapPin className="h-4.5 w-4.5 text-brand-600" />
            Informations &amp; Position sur la carte Sénégal
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nom complet</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Téléphone (Wave / WhatsApp)
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+221 77 ..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Ville / Quartier</label>
              <select
                value={locationId}
                onChange={(e) => handleLocChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                {SENEGAL_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={detectGPS}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-800 font-bold text-xs py-2.5 px-3"
              >
                <LocateFixed className="h-4 w-4" />
                <span>
                  Actualiser via mon GPS ({lat}, {lng})
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Talent Showcase Form (only if TALENT or BOTH) */}
        {isTalentCapable ? (
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Ma vitrine métier (pour vendre mes compétences sur la Carte des Talents)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Métier / Titre</label>
                <input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Ex: Plombier, Électricien, Développeur Web..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Domaine</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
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
                  Votre tarif (FCFA — laissez 0 ou vide si à négocier)
                </label>
                <input
                  type="number"
                  min={0}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mon rayon d&apos;intervention (km)
                </label>
                <input
                  type="number"
                  min={1}
                  max={700}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Compétences (séparées par des virgules)
                </label>
                <input
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="Plomberie, Fuite d'eau, Chauffe-eau..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Présentation / Bio
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <p>
              Votre compte est en mode <strong>Recruteur uniquement</strong> : la vitrine métier
              pour vendre des services est réservée aux comptes <strong>Talent</strong> ou{" "}
              <strong>Talent &amp; Recruteur (Les deux)</strong>.
            </p>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-6 py-3 shadow-glow"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Enregistrement..." : "Enregistrer mon profil"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
