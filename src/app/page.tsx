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
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatFCFA, JOB_CATEGORIES } from "@/lib/senegal";

export const dynamic = "force-dynamic";

export default async function DashboardHomePage() {
  const [talentsCount, recruitersCount, openRequestsCount, latestRequests, topTalents] =
    await Promise.all([
      prisma.talentProfile.count(),
      prisma.recruiterProfile.count(),
      prisma.serviceRequest.count({ where: { status: "OPEN" } }),
      prisma.serviceRequest.findMany({
        where: { status: "OPEN" },
        orderBy: { createdAt: "desc" },
        take: 4,
        include: {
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
        where: { talentProfile: { isNot: null } },
        take: 4,
        include: { talentProfile: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

  return (
    <div className="space-y-5">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#062514] via-[#0c4a25] to-[#16a34a] p-6 text-white shadow-card">
        <div className="relative z-10 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-3 py-1 text-xs font-bold text-emerald-100">
            <MapPin className="h-3.5 w-3.5" />
            Géolocalisation temps réel • Tous les métiers au Sénégal
          </span>
          <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
            Trouvez un travailleur ou un client dans votre rayon sur{" "}
            <span className="text-emerald-300">Ligéyalma</span>
          </h1>
          <p className="mt-2 text-sm text-emerald-50/90 leading-relaxed">
            Choisissez votre quartier (Dakar, Thiès, Mbour, Saint-Louis, Touba...), définissez un
            rayon de 2 km à 50 km sur la carte et connectez-vous directement avec des artisans,
            freelances et recruteurs vérifiés.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/carte-talents"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-brand-800 hover:bg-emerald-50 font-extrabold text-sm px-5 py-3 shadow-sm transition"
            >
              <MapPin className="h-4 w-4 text-brand-600" />
              <span>Ouvrir la Carte des Talents</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/carte-recruteurs"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-950/60 hover:bg-emerald-950/80 border border-emerald-400/40 text-white font-bold text-sm px-5 py-3 transition"
            >
              <Handshake className="h-4 w-4 text-emerald-300" />
              <span>Carte des Recruteurs &amp; Besoins</span>
            </Link>
            <Link
              href="/matching"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm px-4 py-3 transition"
            >
              <Sparkles className="h-4 w-4" />
              <span>Matching IA</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Link
          href="/carte-talents"
          className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card hover:border-brand-400 transition"
        >
          <div className="flex items-center justify-between">
            <span className="h-10 w-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-emerald-50 text-brand-700 text-[11px] font-bold px-2 py-0.5">
              En ligne
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{talentsCount}</p>
          <p className="text-xs font-medium text-slate-500">Travailleurs &amp; artisans géolocalisés</p>
        </Link>

        <Link
          href="/carte-recruteurs"
          className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card hover:border-brand-400 transition"
        >
          <div className="flex items-center justify-between">
            <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Handshake className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-emerald-50 text-brand-700 text-[11px] font-bold px-2 py-0.5">
              Vérifiés
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{recruitersCount}</p>
          <p className="text-xs font-medium text-slate-500">Recruteurs &amp; clients actifs</p>
        </Link>

        <Link
          href="/offres"
          className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card hover:border-brand-400 transition"
        >
          <div className="flex items-center justify-between">
            <span className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Briefcase className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold px-2 py-0.5">
              Ouverts
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{openRequestsCount}</p>
          <p className="text-xs font-medium text-slate-500">Besoins &amp; missions disponibles</p>
        </Link>

        <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between">
            <span className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Wallet className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold px-2 py-0.5">
              FCFA
            </span>
          </div>
          <p className="mt-3 text-lg font-extrabold text-slate-900">Wave • OM • Cash</p>
          <p className="text-xs font-medium text-slate-500">Paiements adaptés au Sénégal</p>
        </div>
      </div>

      {/* Categories Strip */}
      <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-extrabold text-slate-900">
            Explorer tous les métiers au Sénégal
          </h2>
          <Link href="/carte-talents" className="text-xs font-bold text-brand-600 hover:underline">
            Voir sur la carte →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {JOB_CATEGORIES.filter((c) => c !== "Tous les domaines").map((cat) => (
            <Link
              key={cat}
              href={`/carte-talents?q=${encodeURIComponent(cat.split("&")[0].trim())}`}
              className="rounded-full border border-slate-200 bg-slate-50 hover:bg-brand-50 hover:border-brand-300 hover:text-brand-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition"
            >
              {cat}
            </Link>
          ))}
        </div>
      </div>

      {/* Two Columns: Top Talents Nearby + Latest Open Needs */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Top Talents */}
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Talents disponibles autour de Dakar
              </h2>
              <p className="text-xs text-slate-500">Artisans et professionnels vérifiés en ligne</p>
            </div>
            <Link
              href="/carte-talents"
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
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-brand-500 ring-2 ring-white" />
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
                    className="mt-1 inline-block rounded-lg bg-brand-600 hover:bg-brand-700 px-3 py-1 text-[11px] font-bold text-white"
                  >
                    Profil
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
              <p className="text-xs text-slate-500">Envoyez un devis FCFA et décrochez des missions</p>
            </div>
            <Link href="/offres" className="text-xs font-bold text-brand-600 hover:text-brand-700">
              Toutes les offres →
            </Link>
          </div>

          <div className="space-y-3">
            {latestRequests.map((req) => (
              <Link
                key={req.id}
                href={`/offres?selected=${req.id}`}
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
                    Proposer un devis →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
