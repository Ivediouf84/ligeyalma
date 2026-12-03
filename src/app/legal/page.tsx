import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Building2, Phone, Mail, MapPin } from "lucide-react";

export default function LegalPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" /> Retour à l&apos;accueil
      </Link>

      <div className="rounded-2xl bg-gradient-to-r from-[#062514] to-[#128a3d] p-6 text-white shadow-card">
        <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
          <ShieldCheck className="h-4 w-4" />
          <span>Conformité Légale &amp; Registres Sénégal</span>
        </div>
        <h1 className="mt-2 text-2xl font-extrabold">
          Mentions Légales, CGU, CGV &amp; Confidentialité — Ligéyalma
        </h1>
        <p className="mt-1 text-xs text-emerald-100">
          Exploité par INFORMATIQUE SERVICE SENEGAL (I2S) — Gérant : M. Ibou DIOUF
        </p>
      </div>

      {/* Mentions Légales */}
      <section
        id="mentions"
        className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-3"
      >
        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <Building2 className="h-5 w-5 text-brand-600" />
          1. Mentions Légales &amp; Registres
        </h2>
        <div className="text-sm text-slate-700 space-y-1.5 leading-relaxed">
          <p>
            La plateforme <strong>Ligéyalma</strong> (<em>Connecter • Trouver • Réussir</em>) est éditée et
            exploitée par l&apos;entreprise légalement immatriculée au Sénégal :
          </p>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
            <li>
              <strong>Raison sociale :</strong> INFORMATIQUE SERVICE SENEGAL (I2S)
            </li>
            <li>
              <strong>Propriétaire / Gérant :</strong> M. Ibou DIOUF
            </li>
            <li>
              <strong>N.I.N.E.A :</strong> 013573218
            </li>
            <li>
              <strong>RCCM :</strong> SN FTK 2025 A 201
            </li>
            <li>
              <strong>Siège / Adresse :</strong> Ngalagne Diaraf, Commune de Patar Sine / Niakhar,
              Département de Fatick, Sénégal
            </li>
            <li>
              <strong>Téléphone :</strong> +221 78 212 44 56
            </li>
            <li>
              <strong>Email :</strong> ngalagne84@gmail.com
            </li>
          </ul>
        </div>
      </section>

      {/* CGU */}
      <section
        id="cgu"
        className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-2.5"
      >
        <h2 className="text-lg font-extrabold text-slate-900">
          2. Conditions Générales d&apos;Utilisation (CGU)
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Ligéyalma met en relation les travailleurs, artisans, freelances, particuliers et
          entreprises sur l&apos;ensemble des 14 régions du Sénégal. Chaque utilisateur s&apos;engage à
          fournir des informations exactes (identité, téléphone, métier, réalisations) et à activer
          sa localisation GPS lorsqu&apos;il se déclare Disponible. Tout comportement frauduleux ou
          abusif peut entraîner la suspension immédiate du compte par l&apos;administration.
        </p>
      </section>

      {/* CGV */}
      <section
        id="cgv"
        className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-2.5"
      >
        <h2 className="text-lg font-extrabold text-slate-900">
          3. Conditions Générales de Vente (CGV)
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          L&apos;inscription inclut un <strong>Plan Gratuit (0 FCFA)</strong> permettant jusqu&apos;à
          10 messages, 10 publications, 10 devis et 10 favoris. Au-delà, l&apos;accès illimité est
          proposé aux tarifs transparents de <strong>1 000 FCFA</strong> (Chercheurs de travail ou
          Particuliers) et <strong>5 000 FCFA</strong> (Entreprises &amp; Recruteurs), payables par
          Wave, Orange Money, Free Money ou SenePay / PayTech.
        </p>
      </section>

      {/* Confidentialité CDP */}
      <section
        id="confidentialite"
        className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-2.5"
      >
        <h2 className="text-lg font-extrabold text-slate-900">
          4. Politique de Confidentialité (CDP Sénégal)
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Conformément à la loi sénégalaise n° 2008-12 sur la protection des données à caractère
          personnel (CDP), les données collectées (nom, téléphone, localisation GPS volontaire,
          photos de réalisations) servent exclusivement à la mise en relation sur Ligéyalma et ne
          sont jamais revendues à des tiers. Vous pouvez demander la modification ou suppression de
          vos données à tout moment via <strong>ngalagne84@gmail.com</strong>.
        </p>
      </section>

      {/* Cookies */}
      <section
        id="cookies"
        className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-2.5"
      >
        <h2 className="text-lg font-extrabold text-slate-900">
          5. Politique d&apos;Utilisation des Cookies
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Ligéyalma utilise uniquement un cookie technique sécurisé (HTTP-only) strictement
          nécessaire au maintien de votre session authentifiée. Aucun cookie publicitaire tiers
          n&apos;est déposé.
        </p>
      </section>

      {/* Contact */}
      <section
        id="contact"
        className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-card space-y-3"
      >
        <h2 className="text-lg font-extrabold text-slate-900">6. Contact &amp; Support Client</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <a
            href="tel:+221782124456"
            className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-2.5 hover:border-brand-400"
          >
            <Phone className="h-4 w-4 text-brand-600 shrink-0" />
            <div>
              <p className="text-slate-400 font-bold">Téléphone / WhatsApp</p>
              <p className="font-extrabold text-slate-900">+221 78 212 44 56</p>
            </div>
          </a>
          <a
            href="mailto:ngalagne84@gmail.com"
            className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-2.5 hover:border-brand-400"
          >
            <Mail className="h-4 w-4 text-brand-600 shrink-0" />
            <div>
              <p className="text-slate-400 font-bold">Email Support</p>
              <p className="font-extrabold text-slate-900">ngalagne84@gmail.com</p>
            </div>
          </a>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-2.5">
            <MapPin className="h-4 w-4 text-brand-600 shrink-0" />
            <div>
              <p className="text-slate-400 font-bold">Adresse</p>
              <p className="font-bold text-slate-900">Ngalagne Diaraf, Fatick, Sénégal</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
