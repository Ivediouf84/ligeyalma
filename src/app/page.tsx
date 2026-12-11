import React from "react";
import Link from "next/link";
import {
  MapPin,
  Handshake,
  Sparkles,
  Briefcase,
  ArrowRight,
  CheckCircle2,
  Star,
  Clock,
  ShieldCheck,
  Users,
  Lock,
  UserPlus,
  LogIn,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isUserConnected } from "@/lib/presence";
import { formatFCFA, JOB_CATEGORIES } from "@/lib/senegal";
import { TOTAL_TRADES_COUNT } from "@/lib/trades";

export const dynamic = "force-dynamic";

export default async function DashboardHomePage() {
  const currentUser = await getCurrentUser();
  const isAuthenticated = Boolean(currentUser);

  const [talentsCount, recruitersCount, openRequestsCount, latestRequests, topTalents] =
    isAuthenticated
      ? await Promise.all([
          prisma.talentProfile.count(),
          prisma.recruiterProfile.count(),
          prisma.serviceRequest.count({ where: { status: "OPEN" } }),
          prisma.serviceRequest.findMany({
            where: { status: "OPEN" },
            orderBy: { createdAt: "desc" },
            take: 4,
            select: {
              id: true,
              title: true,
              city: true,
              neighborhood: true,
              budgetMin: true,
              budgetMax: true,
              urgency: true,
              author: {
                select: {
                  fullName: true,
                  avatarUrl: true,
                  isVerified: true,
                  recruiterProfile: { select: { companyName: true } },
                },
              },
              _count: { select: { proposals: true } },
            },
          }),
          prisma.user.findMany({
            where: { talentProfile: { isNot: null }, isSuspended: false },
            take: 6,
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              city: true,
              neighborhood: true,
              isOnline: true,
              lastSeenAt: true,
              isVerified: true,
              talentProfile: {
                select: { title: true, hourlyRate: true, ratingAvg: true },
              },
            },
            orderBy: [{ isOnline: "desc" }, { createdAt: "desc" }],
          }),
        ])
      : [0, 0, 0, [], []];

  const gateHref = (target: string) => (isAuthenticated ? target : "/inscription");

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Welcome Banner — Stunning premium glossy mobile-first hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#042412] via-[#0b5a2b] to-[#16a34a] p-5 sm:p-7 text-white shadow-[0_20px_45px_-18px_rgba(6,55,28,0.55)] border border-emerald-300/25">
        <div aria-hidden="true" className="hero-pattern pointer-events-none absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-emerald-300/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-amber-300/20 blur-3xl"
        />
        <div className="relative z-10 max-w-3xl mx-auto sm:mx-0">
          <div className="flex justify-center sm:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/30 px-3.5 py-1 text-[11px] sm:text-xs font-extrabold text-emerald-100 shadow-xs">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>14 régions du Sénégal • Géolocalisation en direct</span>
            </span>
          </div>

          <h1 className="mt-3 text-xl sm:text-3xl font-extrabold tracking-tight leading-snug text-center sm:text-left drop-shadow-xs">
            Trouvez un travail ou le bon professionnel près de chez vous sur{" "}
            <span className="text-amber-300">Ligéyalma</span>
          </h1>

          <p className="mt-2 text-xs sm:text-sm text-emerald-50/95 leading-relaxed text-center sm:text-left">
            Besoin d&apos;un artisan, d&apos;un prestataire ou d&apos;un client ? Localisez en un
            clic les travailleurs et recruteurs disponibles autour de vous, partout au Sénégal, et
            contactez-les directement — sans intermédiaire !
          </p>

          {/* 4 boutons principaux ultra-visibles, brillants et attirants */}
          <div className="mt-5 max-w-xl mx-auto sm:mx-0">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <Link
                href={gateHref("/carte-talents")}
                prefetch={false}
                className="btn-modern btn-glass flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl font-extrabold text-xs sm:text-sm px-3 sm:px-5 py-3.5 text-center"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-brand-700 shrink-0">
                  <MapPin className="h-3.5 w-3.5" />
                </span>
                <span className="leading-tight">Carte des Talents</span>
                <ArrowRight className="hidden sm:inline h-4 w-4 shrink-0 text-brand-600" />
              </Link>
              <Link
                href={gateHref("/carte-recruteurs")}
                prefetch={false}
                className="btn-modern btn-dark flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl font-extrabold text-xs sm:text-sm px-3 sm:px-5 py-3.5 text-center"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/25 text-emerald-300 shrink-0">
                  <Handshake className="h-3.5 w-3.5" />
                </span>
                <span className="leading-tight">Carte Recruteurs</span>
              </Link>
              <Link
                href={gateHref("/offres")}
                prefetch={false}
                className="btn-modern btn-primary flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl font-extrabold text-xs sm:text-sm px-3 sm:px-5 py-3.5 text-center"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20 text-amber-300 shrink-0">
                  <Briefcase className="h-3.5 w-3.5" />
                </span>
                <span className="leading-tight">Offres &amp; Besoins</span>
              </Link>
              <Link
                href={gateHref("/matching")}
                prefetch={false}
                className="btn-modern btn-gold flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl font-extrabold text-xs sm:text-sm px-3 sm:px-5 py-3.5 text-center"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-950/10 text-slate-950 shrink-0">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="leading-tight">Matching IA</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards — VISIBLES UNIQUEMENT AUX UTILISATEURS INSCRITS / CONNECTÉS */}
      {isAuthenticated && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <Link
            href="/carte-talents"
            prefetch={false}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-white to-emerald-50/70 p-3 sm:p-4 border border-emerald-200/70 shadow-sm hover:shadow-md hover:border-brand-400 transition-all"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Users className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-emerald-100/90 text-brand-800 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 whitespace-nowrap">
                En ligne
              </span>
            </div>
            <p className="mt-2.5 sm:mt-3 text-xl sm:text-2xl font-extrabold text-slate-900 leading-none">
              {talentsCount}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-semibold text-slate-600 leading-snug">
              Travailleurs &amp; artisans
            </p>
          </Link>

          <Link
            href="/carte-recruteurs"
            prefetch={false}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-white to-teal-50/70 p-3 sm:p-4 border border-teal-200/70 shadow-sm hover:shadow-md hover:border-teal-400 transition-all"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-700 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Handshake className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-teal-100/90 text-teal-800 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 whitespace-nowrap">
                Actifs
              </span>
            </div>
            <p className="mt-2.5 sm:mt-3 text-xl sm:text-2xl font-extrabold text-slate-900 leading-none">
              {recruitersCount}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-semibold text-slate-600 leading-snug">
              Recruteurs &amp; clients
            </p>
          </Link>

          <Link
            href="/offres"
            prefetch={false}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-white to-amber-50/70 p-3 sm:p-4 border border-amber-200/80 shadow-sm hover:shadow-md hover:border-amber-400 transition-all"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Briefcase className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-amber-100/90 text-amber-800 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 whitespace-nowrap">
                Ouverts
              </span>
            </div>
            <p className="mt-2.5 sm:mt-3 text-xl sm:text-2xl font-extrabold text-slate-900 leading-none">
              {openRequestsCount}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-semibold text-slate-600 leading-snug">
              Offres &amp; besoins
            </p>
          </Link>

          <Link
            href="/carte-talents"
            prefetch={false}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-white to-sky-50/70 p-3 sm:p-4 border border-sky-200/80 shadow-sm hover:shadow-md hover:border-sky-400 transition-all"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-sky-100/90 text-sky-800 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 whitespace-nowrap">
                Sénégal
              </span>
            </div>
            <p className="mt-2.5 sm:mt-3 text-base sm:text-xl font-extrabold text-slate-900 leading-none whitespace-nowrap">
              14 Régions
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-semibold text-slate-600 leading-snug">
              {TOTAL_TRADES_COUNT} métiers couverts
            </p>
          </Link>
        </div>
      )}

      {/* Categories Strip */}
      <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-extrabold text-slate-900">
            Explorer tous les métiers au Sénégal
          </h2>
          <Link
            href={gateHref("/carte-talents")}
            prefetch={false}
            className="text-xs font-bold text-brand-600 hover:underline"
          >
            Voir sur la carte →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {JOB_CATEGORIES.filter((c) => c !== "Tous les domaines").map((cat) => (
            <Link
              key={cat}
              href={gateHref(`/carte-talents?q=${encodeURIComponent(cat.split("&")[0].trim())}`)}
              prefetch={false}
              className="rounded-full border border-slate-200 bg-slate-50 hover:bg-brand-50 hover:border-brand-300 hover:text-brand-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition"
            >
              {cat}
            </Link>
          ))}
        </div>
      </div>

      {/* Si NON connecté : carte d'invitation à s'inscrire (aucune donnée ni statistique exposée) */}
      {!isAuthenticated ? (
        <div className="rounded-2xl bg-white p-6 sm:p-8 border border-brand-200/80 shadow-card text-center space-y-4">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-brand-200 text-brand-600 flex items-center justify-center mx-auto">
            <Lock className="h-6 w-6" />
          </div>
          <div className="max-w-xl mx-auto space-y-1.5">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Créez votre compte gratuit pour accéder à toute la plateforme
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Inscrivez-vous en moins d&apos;une minute pour consulter la carte géolocalisée des
              talents et recruteurs, parcourir les offres &amp; besoins, voir les profils et
              contacter directement les membres partout au Sénégal.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/inscription"
              className="btn-modern btn-primary inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-sm px-6 py-3.5"
            >
              <UserPlus className="h-4 w-4" />
              <span>Créer mon compte gratuitement</span>
            </Link>
            <Link
              href="/connexion"
              className="btn-modern btn-glass inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-sm px-5 py-3.5"
            >
              <LogIn className="h-4 w-4 text-brand-600" />
              <span>Déjà inscrit ? Se connecter</span>
            </Link>
          </div>
        </div>
      ) : (
        /* Two Columns: Top Talents Nearby + Latest Open Needs (membres connectés uniquement) */
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Top Talents */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Talents disponibles au Sénégal
                </h2>
                <p className="text-xs text-slate-500">Derniers artisans et professionnels inscrits</p>
              </div>
              <Link
                href="/carte-talents"
                prefetch={false}
                className="text-xs font-bold text-brand-600 hover:text-brand-700"
              >
                Voir la carte →
              </Link>
            </div>

            <div className="space-y-3">
              {topTalents.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 hover:border-brand-300 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={t.avatarUrl || ""}
                        alt={t.fullName}
                        loading="lazy"
                        decoding="async"
                        className="h-11 w-11 rounded-full object-cover"
                      />
                      <span
                        title={isUserConnected(t.lastSeenAt) ? "En ligne maintenant" : "Hors ligne"}
                        className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                          isUserConnected(t.lastSeenAt) ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate flex items-center gap-1">
                        {t.fullName}
                        {t.isVerified && <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />}
                      </p>
                      <p className="text-xs font-semibold text-brand-700 truncate">
                        {t.talentProfile?.title}
                      </p>
                      <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>
                          {t.city}, {t.neighborhood}
                        </span>
                        <span className="flex items-center gap-0.5 font-bold text-slate-700">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {t.talentProfile?.ratingAvg.toFixed(1)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-slate-900">
                      {formatFCFA(t.talentProfile?.hourlyRate ?? 0)}
                    </p>
                    <Link
                      href={`/utilisateurs/${t.id}`}
                      prefetch={false}
                      className="btn-modern btn-primary mt-1 inline-block rounded-xl px-3.5 py-1.5 text-[11px] font-extrabold"
                    >
                      Voir profil
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Latest Open Needs */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Derniers besoins &amp; offres publiés
                </h2>
                <p className="text-xs text-slate-500">
                  Consultez les publications et contactez directement les auteurs
                </p>
              </div>
              <Link
                href="/offres"
                prefetch={false}
                className="text-xs font-bold text-brand-600 hover:text-brand-700"
              >
                Toutes les offres →
              </Link>
            </div>

            <div className="space-y-3">
              {latestRequests.map((req) => (
                <Link
                  key={req.id}
                  href={`/offres?selected=${req.id}`}
                  prefetch={false}
                  className="block rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-brand-300 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1">
                      {req.title}
                    </h3>
                    <span className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 shrink-0">
                      {req.urgency}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-800">
                      {req.author.recruiterProfile?.companyName || req.author.fullName}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      {req.city}, {req.neighborhood}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {req._count.proposals} devis
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-brand-700">
                      Budget : {formatFCFA(req.budgetMin)} – {formatFCFA(req.budgetMax)}
                    </span>
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                      Voir &amp; contacter →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
