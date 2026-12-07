"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Building2, MapPin, Phone, Mail, FileCheck2 } from "lucide-react";
import { useAuth } from "./AuthContext";

export function AppFooter() {
  const { user } = useAuth();

  return (
    <footer className="mt-10 rounded-2xl bg-[#04140c] text-slate-300 border border-emerald-900/60 overflow-hidden shadow-card">
      <div className="px-6 py-9 lg:px-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-8">
        {/* Colonne 1 : Ligéyalma */}
        <div className="xl:col-span-3 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-ligeyalma.jpg?v=3"
              alt="Logo Ligéyalma"
              loading="lazy"
              decoding="async"
              className="h-10 w-10 shrink-0 rounded-full object-cover bg-white ring-2 ring-emerald-500/40"
            />
            <span className="text-xl font-extrabold tracking-tight text-white">
              Ligéyal<span className="text-emerald-400">ma</span>
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-400">
            Plateforme numérique géolocalisée de mise en relation entre travailleurs, artisans,
            freelances, particuliers et entreprises dans les 14 régions du Sénégal.
          </p>

          <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Données &amp; profils sécurisés (CDP Sénégal)</span>
          </div>
        </div>

        {/* Colonne 2 : PLATEFORME */}
        <div className="xl:col-span-2 space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Plateforme
          </h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <Link href="/" className="hover:text-emerald-400 transition">
                Accueil
              </Link>
            </li>
            <li>
              <Link
                href={user ? "/carte-talents" : "/inscription"}
                prefetch={false}
                className="hover:text-emerald-400 transition"
              >
                Carte des talents
              </Link>
            </li>
            <li>
              <Link
                href={user ? "/carte-recruteurs" : "/inscription"}
                prefetch={false}
                className="hover:text-emerald-400 transition"
              >
                Carte des recruteurs
              </Link>
            </li>
            {!user?.isAdmin && (
              <li>
                <Link
                  href={user ? "/abonnement" : "/inscription"}
                  prefetch={false}
                  className="hover:text-emerald-400 transition"
                >
                  Grille des Tarifs (0 / 1 000 / 5 000 FCFA)
                </Link>
              </li>
            )}
            <li>
              <Link href="/inscription" className="hover:text-emerald-400 transition">
                Créer un compte
              </Link>
            </li>
            <li>
              <Link href="/connexion" className="hover:text-emerald-400 transition">
                Espace Membre / Connexion
              </Link>
            </li>
          </ul>
        </div>

        {/* Colonne 3 : CONFORMITÉ LÉGALE */}
        <div className="xl:col-span-3 space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Conformité Légale
          </h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <Link href="/legal#mentions" className="hover:text-emerald-400 transition">
                Mentions Légales &amp; Registres
              </Link>
            </li>
            <li>
              <Link href="/legal#cgv" className="hover:text-emerald-400 transition">
                Conditions Générales de Vente (CGV)
              </Link>
            </li>
            <li>
              <Link href="/legal#cgu" className="hover:text-emerald-400 transition">
                Conditions Générales d&apos;Utilisation (CGU)
              </Link>
            </li>
            <li>
              <Link href="/legal#confidentialite" className="hover:text-emerald-400 transition">
                Politique de Confidentialité (CDP)
              </Link>
            </li>
            <li>
              <Link href="/suppression-compte" className="hover:text-emerald-400 transition">
                Suppression de compte &amp; données
              </Link>
            </li>
            <li>
              <Link href="/legal#cookies" className="hover:text-emerald-400 transition">
                Politique d&apos;Utilisation des Cookies
              </Link>
            </li>
            <li>
              <Link href="/legal#contact" className="hover:text-emerald-400 transition">
                Contact &amp; Support Client
              </Link>
            </li>
          </ul>
        </div>

        {/* Colonne 4 : EXPLOITANT & REGISTRES */}
        <div className="xl:col-span-4 space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Exploitant &amp; Registres
          </h3>

          <div className="flex items-start gap-2.5">
            <Building2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-extrabold text-white">INFORMATIQUE SERVICE SENEGAL (I2S)</p>
              <p className="text-slate-400">Gérant : M. Ibou DIOUF</p>
            </div>
          </div>

          <div className="rounded-xl bg-[#072115] border border-emerald-800/70 px-3.5 py-2.5 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 font-semibold">N.I.N.E.A :</span>
              <span className="font-mono font-extrabold text-emerald-400">013573218</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 font-semibold">RCCM :</span>
              <span className="font-mono font-extrabold text-emerald-400">SN FTK 2025 A 201</span>
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-slate-300">
            <p className="flex items-start gap-2">
              <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Ngalagne Diaraf, Commune de Patar Sine / Niakhar, Département de Fatick, Sénégal
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <a href="tel:+221782124456" className="hover:text-emerald-400 transition">
                +221 78 212 44 56
              </a>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <a href="mailto:ngalagne84@gmail.com" className="hover:text-emerald-400 transition">
                ngalagne84@gmail.com
              </a>
            </p>
          </div>

          <div className="pt-1 space-y-1.5">
            <p className="text-[11px] text-slate-400">Paiements certifiés SenePay :</p>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              <span className="rounded-md bg-sky-950/90 border border-sky-700/60 px-2.5 py-0.5 text-sky-300">
                Wave
              </span>
              <span className="rounded-md bg-amber-950/90 border border-amber-700/60 px-2.5 py-0.5 text-amber-400">
                Orange Money
              </span>
              <span className="rounded-md bg-indigo-950/90 border border-indigo-700/60 px-2.5 py-0.5 text-indigo-300">
                Free Money
              </span>
              <span className="rounded-md bg-emerald-950/90 border border-emerald-700/60 px-2.5 py-0.5 text-emerald-300">
                SenePay
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Registration Bar */}
      <div className="px-6 pb-6 lg:px-8">
        <div className="rounded-xl bg-[#071d12] border border-emerald-900/80 px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-900/60 border border-emerald-700/50 text-emerald-400 flex items-center justify-center shrink-0">
              <FileCheck2 className="h-4.5 w-4.5" />
            </div>
            <div className="text-xs">
              <p className="font-extrabold text-white">
                Entreprise Légalement Immatriculée au Sénégal
              </p>
              <p className="text-slate-400">
                Exploitant : <strong className="text-slate-200">INFORMATIQUE SERVICE SENEGAL (I2S)</strong>{" "}
                — Propriétaire : <strong className="text-slate-200">M. Ibou DIOUF</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold">
            <span className="rounded-lg bg-[#04140c] border border-emerald-700/60 px-3 py-1 text-emerald-400">
              NINEA : 013573218
            </span>
            <span className="rounded-lg bg-[#04140c] border border-emerald-700/60 px-3 py-1 text-emerald-400">
              RCCM : SN FTK 2025 A 201
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
