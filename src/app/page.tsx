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
  UserPlus,
  LogIn,
  Megaphone,
  ClipboardList,
  BellRing,
  MessageSquare,
  PhoneCall,
  Zap,
  Compass,
  Award,
  Heart,
  Radio,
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
  const firstName = currentUser?.fullName?.trim().split(/\s+/)[0] || "";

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
              kind: true,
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
              _count: { select: { proposals: true, likes: true } },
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
    <div className="space-y-2.5 sm:space-y-5 animate-fade-in-up">
      {/* HERO BANNER — Ultra-compact & punchy on mobile so the 4 KPI cards appear above the fold */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#031d0e] via-[#095326] to-[#16a34a] p-3 sm:p-6 text-white shadow-[0_20px_45px_-18px_rgba(4,45,21,0.62)] border border-emerald-300/30">
        <div
          aria-hidden="true"
          className="hero-pattern pointer-events-none absolute inset-0 opacity-55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-emerald-300/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-white/15 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-8 space-y-2 sm:space-y-3">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/30 px-2.5 sm:px-3 py-0.5 text-[10px] sm:text-xs font-extrabold text-emerald-50 shadow-xs">
                <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-300 animate-ping shrink-0" />
                <span>
                  {isAuthenticated
                    ? `Bon retour ${firstName} • 14 régions`
                    : `N°1 au Sénégal • 14 régions • ${TOTAL_TRADES_COUNT} métiers`}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/65 border border-white/25 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                <Zap className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-emerald-300 shrink-0" />
                <span>0 % commission</span>
              </span>
            </div>

            <h1 className="text-[17px] sm:text-3xl font-black tracking-tight leading-tight text-center sm:text-left drop-shadow-xs">
              {isAuthenticated ? (
                <>
                  Un travail ou le bon pro près de vous{" "}
                  <span className="text-emerald-200 underline decoration-white/60 underline-offset-4">
                    en 1 clic !
                  </span>
                </>
              ) : (
                <>
                  Trouvez un travail ou un pro près de vous{" "}
                  <span className="text-emerald-200 underline decoration-white/60 underline-offset-4">
                    en 1 clic !
                  </span>
                </>
              )}
            </h1>

            {/* Primary Visitor Conversion Bar */}
            {!isAuthenticated && (
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2.5">
                <Link
                  href="/inscription"
                  className="btn-modern btn-silver btn-sheen inline-flex items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl font-extrabold text-[11px] sm:text-sm px-2.5 sm:px-5 py-2 sm:py-3 whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-brand-700 shrink-0" />
                  <span>Compte gratuit</span>
                  <ArrowRight className="hidden sm:inline h-4 w-4 shrink-0" />
                </Link>
                <Link
                  href="/connexion"
                  className="btn-modern btn-noir btn-sheen inline-flex items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl font-extrabold text-[11px] sm:text-sm px-2.5 sm:px-5 py-2 sm:py-3 whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-300 shrink-0" />
                  <span>Se connecter</span>
                </Link>
              </div>
            )}

            {/* 4 Main Action Buttons — Green / White / Gray / Black Ultra-Modern Harmony */}
            <div className="max-w-2xl mx-auto sm:mx-0">
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                <Link
                  href={gateHref("/carte-talents")}
                  prefetch={false}
                  className="btn-modern btn-glass btn-sheen flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl font-extrabold text-xs sm:text-sm px-2.5 sm:px-4 py-2.5 sm:py-3 text-center"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-brand-700 shrink-0">
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                  <span className="leading-tight truncate">Carte Talents</span>
                </Link>

                <Link
                  href={gateHref("/carte-recruteurs")}
                  prefetch={false}
                  className="btn-modern btn-noir btn-sheen flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl font-extrabold text-xs sm:text-sm px-2.5 sm:px-4 py-2.5 sm:py-3 text-center"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/25 text-emerald-300 shrink-0">
                    <Handshake className="h-3.5 w-3.5" />
                  </span>
                  <span className="leading-tight truncate">Carte Recruteurs</span>
                </Link>

                <Link
                  href={gateHref("/offres?tab=OFFRE")}
                  prefetch={false}
                  className="btn-modern btn-noir btn-outline-ink btn-sheen flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl font-extrabold text-xs sm:text-sm px-2.5 sm:px-4 py-2.5 sm:py-3 text-center"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/15 text-white shrink-0">
                    <Megaphone className="h-3.5 w-3.5" />
                  </span>
                  <span className="leading-tight">Offres</span>
                </Link>

                <Link
                  href={gateHref("/offres?tab=BESOIN")}
                  prefetch={false}
                  className="btn-modern btn-primary btn-outline-ink btn-sheen flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl font-extrabold text-xs sm:text-sm px-2.5 sm:px-4 py-2.5 sm:py-3 text-center"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20 text-white shrink-0">
                    <ClipboardList className="h-3.5 w-3.5" />
                  </span>
                  <span className="leading-tight">Besoins</span>
                </Link>
              </div>

              {/* Publish Buttons — Clean Silver/White & Charcoal/Gray */}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  href={gateHref("/offres?publier=offre")}
                  prefetch={false}
                  className="btn-modern btn-silver btn-sheen flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl font-extrabold text-xs sm:text-sm px-3 py-2.5 text-center"
                >
                  <Megaphone className="h-4 w-4 text-slate-900 shrink-0" />
                  <span>Publier une offre</span>
                </Link>
                <Link
                  href={gateHref("/offres?publier=besoin")}
                  prefetch={false}
                  className="btn-modern btn-dark btn-outline-ink btn-sheen flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl font-extrabold text-xs sm:text-sm px-3 py-2.5 text-center"
                >
                  <ClipboardList className="h-4 w-4 text-emerald-300 shrink-0" />
                  <span>Publier un besoin</span>
                </Link>
              </div>

              {/* 2 SPECIAL EXCEPTIONAL FEATURE BUTTONS: Wuutal ligeykat & Wonel sa ligey */}
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Link
                  href={gateHref("/matching")}
                  prefetch={false}
                  className="btn-modern btn-wuutal btn-sheen flex items-center justify-between gap-2.5 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white/50 shrink-0">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-base sm:text-lg font-black tracking-tight text-white leading-tight">
                        Wuutal ligeykat
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-200 truncate">
                        Trouver un travailleur autour
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4.5 w-4.5 text-emerald-300 shrink-0" />
                </Link>

                <Link
                  href={gateHref("/wonel-sa-ligey")}
                  prefetch={false}
                  className="btn-modern btn-wonel btn-sheen flex items-center justify-between gap-2.5 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950 text-emerald-400 ring-2 ring-emerald-500 shrink-0">
                      <Radio className="h-5 w-5 animate-pulse" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-base sm:text-lg font-black tracking-tight text-slate-950 leading-tight">
                        Wonel sa ligey
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600 truncate">
                        GPS actif &amp; profil 100 %
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4.5 w-4.5 text-brand-700 shrink-0" />
                </Link>
              </div>
            </div>

            {/* Trust Micro-Pills (desktop/tablet only to keep mobile ultra-compact) */}
            <div className="hidden sm:flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-emerald-100/95">
              <span className="inline-flex items-center gap-1">
                <Compass className="h-3.5 w-3.5 text-emerald-300" />
                GPS de 200 m à 700 km
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5 text-emerald-300" />
                Messagerie instantanée
              </span>
              <span className="inline-flex items-center gap-1">
                <PhoneCall className="h-3.5 w-3.5 text-emerald-300" />
                Appel direct 1 clic
              </span>
              <span className="inline-flex items-center gap-1">
                <BellRing className="h-3.5 w-3.5 text-emerald-300" />
                Alertes Push temps réel
              </span>
            </div>
          </div>

          {/* Right Hero Column — Visual Highlight Showcase Card (Desktop & Tablet) */}
          <div className="hidden lg:block lg:col-span-4">
            <div className="animate-float-slow rounded-3xl bg-white/12 backdrop-blur-md border border-white/25 p-4 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-200/35 px-2.5 py-1 text-[11px] font-extrabold text-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse" />
                  Réseau actif Sénégal
                </span>
                <Award className="h-5 w-5 text-white" />
              </div>

              <div className="space-y-2">
                <div className="rounded-2xl bg-white/15 border border-white/20 p-2.5 flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-950 font-black shrink-0 shadow-xs">
                    <MapPin className="h-4 w-4 text-brand-700" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">Localisation GPS précise</p>
                    <p className="text-[11px] text-emerald-100/85">
                      Dakar, Thiès, Mbour, Touba, Saint-Louis...
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/15 border border-white/20 p-2.5 flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-emerald-400 font-black shrink-0 shadow-xs">
                    <Heart className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">Offres &amp; Besoins en direct</p>
                    <p className="text-[11px] text-emerald-100/85">
                      Photos, J&apos;aime, partage WhatsApp &amp; devis
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/15 border border-white/20 p-2.5 flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white font-black shrink-0 shadow-xs">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">Gratuit pour démarrer</p>
                    <p className="text-[11px] text-emerald-100/85">
                      3 publications/mois offertes • Sans carte bancaire
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI CARDS — VISIBLES UNIQUEMENT AUX UTILISATEURS INSCRITS / CONNECTÉS (4 cartes compactes visibles dès l'ouverture mobile) */}
      {isAuthenticated && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          <Link
            href="/carte-talents"
            prefetch={false}
            className="card-premium group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-br from-white via-white to-emerald-50/80 p-2.5 sm:p-4"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="h-7 w-7 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Users className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-emerald-100/90 text-brand-800 text-[9px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 whitespace-nowrap">
                En ligne
              </span>
            </div>
            <p className="mt-1.5 sm:mt-3 text-lg sm:text-2xl font-extrabold text-slate-900 leading-none">
              {talentsCount}
            </p>
            <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight truncate">
              Travailleurs &amp; artisans
            </p>
          </Link>

          <Link
            href="/carte-recruteurs"
            prefetch={false}
            className="card-premium group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-br from-white via-white to-teal-50/80 p-2.5 sm:p-4"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="h-7 w-7 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-gradient-to-br from-teal-500 to-emerald-700 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Handshake className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-teal-100/90 text-teal-800 text-[9px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 whitespace-nowrap">
                Actifs
              </span>
            </div>
            <p className="mt-1.5 sm:mt-3 text-lg sm:text-2xl font-extrabold text-slate-900 leading-none">
              {recruitersCount}
            </p>
            <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight truncate">
              Recruteurs &amp; clients
            </p>
          </Link>

          <Link
            href="/offres"
            prefetch={false}
            className="card-premium group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-br from-white via-white to-slate-100/90 p-2.5 sm:p-4"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="h-7 w-7 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-gradient-to-br from-slate-800 to-slate-950 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Briefcase className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-slate-200/80 text-slate-900 text-[9px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 whitespace-nowrap">
                Ouverts
              </span>
            </div>
            <p className="mt-1.5 sm:mt-3 text-lg sm:text-2xl font-extrabold text-slate-900 leading-none">
              {openRequestsCount}
            </p>
            <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight truncate">
              Offres &amp; besoins
            </p>
          </Link>

          <Link
            href="/carte-talents"
            prefetch={false}
            className="card-premium group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-br from-white via-white to-emerald-50/80 p-2.5 sm:p-4"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="h-7 w-7 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-gradient-to-br from-emerald-700 to-slate-900 text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <MapPin className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
              </span>
              <span className="rounded-full bg-emerald-100/90 text-brand-800 text-[9px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 whitespace-nowrap">
                Sénégal
              </span>
            </div>
            <p className="mt-1.5 sm:mt-3 text-base sm:text-xl font-extrabold text-slate-900 leading-none whitespace-nowrap">
              14 Régions
            </p>
            <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight truncate">
              {TOTAL_TRADES_COUNT} métiers couverts
            </p>
          </Link>
        </div>
      )}

      {/* VISITOR SECTION 1 : Comment ça marche en 3 étapes irrésistibles (ZERO donnée privée) */}
      {!isAuthenticated && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-brand-800 px-2.5 py-0.5 text-[11px] font-extrabold">
                <Sparkles className="h-3 w-3" />
                Simple, rapide &amp; efficace
              </span>
              <h2 className="mt-1 text-lg sm:text-xl font-black text-slate-900">
                Comment ça marche en 3 étapes
              </h2>
            </div>
            <Link
              href="/inscription"
              className="text-xs font-extrabold text-brand-700 hover:underline inline-flex items-center gap-1"
            >
              Commencer gratuitement <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="card-premium rounded-2xl p-5 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-brand-700 text-white font-black text-sm shadow-sm">
                  01
                </span>
                <UserPlus className="h-5 w-5 text-brand-600" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Inscrivez-vous en 30 secondes
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Choisissez votre profil : <strong>Talent</strong>, <strong>Recruteur</strong> ou{" "}
                <strong>Les deux</strong> (recommandé) avec votre numéro sénégalais et votre métier.
              </p>
            </div>

            <div className="card-premium rounded-2xl p-5 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 text-white font-black text-sm shadow-sm">
                  02
                </span>
                <MapPin className="h-5 w-5 text-slate-800" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Repérez autour de vous par GPS
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Réglez votre rayon de <strong>200 m à 700 km</strong> pour voir les professionnels
                en ligne dans votre quartier ou parcourir les offres &amp; besoins illustrés.
              </p>
            </div>

            <div className="card-premium rounded-2xl p-5 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 text-white font-black text-sm shadow-sm">
                  03
                </span>
                <PhoneCall className="h-5 w-5 text-teal-600" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Contactez &amp; travaillez direct
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Envoyez un message instantané, appelez en un clic, recevez des notifications même
                application fermée et gardez <strong>100 % de vos revenus</strong>.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* VISITOR SECTION 2 : Pourquoi les membres reviennent chaque jour */}
      {!isAuthenticated && (
        <section className="rounded-3xl bg-white/95 p-5 sm:p-6 border border-emerald-200/80 shadow-card space-y-4">
          <div className="text-center max-w-2xl mx-auto space-y-1">
            <h2 className="text-lg sm:text-2xl font-black text-slate-900">
              Pourquoi tout le monde adopte{" "}
              <span className="text-brand-700">Ligéyalma</span> ?
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Conçue spécialement pour le terrain au Sénégal : rapide, fluide et pensée pour
              transformer chaque visite en opportunité réelle.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-white border border-emerald-200/70 p-4 space-y-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-xs">
                <Compass className="h-4.5 w-4.5" />
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">Présence en direct</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Voyez qui est connecté maintenant (point vert) et prêt à intervenir immédiatement.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-slate-100 to-white border border-slate-200/80 p-4 space-y-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
                <Megaphone className="h-4.5 w-4.5" />
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">Offres &amp; Besoins photo</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Publiez vos services ou besoins avec photo, récoltez des J&apos;aime et partagez sur
                WhatsApp.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-white border border-sky-200/80 p-4 space-y-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
                <BellRing className="h-4.5 w-4.5" />
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">Alertes même app fermée</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Ne ratez plus aucun client : notification instantanée à chaque message, devis ou
                J&apos;aime.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-teal-50 to-white border border-teal-200/80 p-4 space-y-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
                <ShieldCheck className="h-4.5 w-4.5" />
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">Tarifs 100 % Sénégal</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Plan Gratuit (3 pubs/mois) ou Pass Pro dès 1 000 FCFA via Wave &amp; Orange Money.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Categories Strip */}
      <section className="card-premium rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Explorer les {TOTAL_TRADES_COUNT} métiers au Sénégal
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500">
              Cliquez sur un domaine pour trouver immédiatement des professionnels autour de vous
            </p>
          </div>
          <Link
            href={gateHref("/carte-talents")}
            prefetch={false}
            className="btn-modern btn-glass rounded-full px-3.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
          >
            <span>Voir sur la carte</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {JOB_CATEGORIES.filter((c) => c !== "Tous les domaines").map((cat) => (
            <Link
              key={cat}
              href={gateHref(`/carte-talents?q=${encodeURIComponent(cat.split("&")[0].trim())}`)}
              prefetch={false}
              className="btn-modern rounded-full border border-emerald-200/80 bg-emerald-50/60 hover:bg-brand-600 hover:border-brand-600 hover:text-white px-3.5 py-1.5 text-xs font-bold text-slate-800"
            >
              {cat}
            </Link>
          ))}
        </div>
      </section>

      {/* Si NON connecté : Grande bannière finale irrésistible d'inscription (0 donnée privée) */}
      {!isAuthenticated ? (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#052c16] via-[#0d6b32] to-[#15803d] p-6 sm:p-8 text-white shadow-[0_20px_45px_-16px_rgba(6,55,28,0.55)] border border-emerald-300/30 text-center space-y-4">
          <div
            aria-hidden="true"
            className="hero-pattern pointer-events-none absolute inset-0 opacity-45"
          />
          <div className="relative z-10 max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/30 px-3.5 py-1 text-xs font-extrabold text-white">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              Accès complet gratuit • Inscription en 30 secondes
            </span>
            <h2 className="text-xl sm:text-3xl font-black tracking-tight leading-snug">
              Des clients et des missions vous attendent déjà autour de vous !
            </h2>
            <p className="text-xs sm:text-sm text-emerald-50/95 leading-relaxed">
              Rejoignez Ligéyalma maintenant pour débloquer la carte géolocalisée des talents &amp;
              recruteurs, consulter toutes les offres et besoins publiés, et contacter directement
              les membres partout au Sénégal.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/inscription"
                className="btn-modern btn-silver btn-sheen inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-sm px-6 py-3.5"
              >
                <UserPlus className="h-4.5 w-4.5" />
                <span>Créer mon compte gratuitement</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/connexion"
                className="btn-modern btn-glass btn-sheen inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-sm px-5 py-3.5"
              >
                <LogIn className="h-4 w-4 text-brand-700" />
                <span>Déjà inscrit ? Se connecter</span>
              </Link>
            </div>
          </div>
        </section>
      ) : (
        /* Two Columns: Top Talents Nearby + Latest Open Needs (membres connectés uniquement) */
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Top Talents */}
          <div className="card-premium rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4 gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Talents disponibles au Sénégal
                </h2>
                <p className="text-xs text-slate-500">Derniers artisans et professionnels inscrits</p>
              </div>
              <Link
                href="/carte-talents"
                prefetch={false}
                className="btn-modern btn-glass rounded-full px-3 py-1 text-xs font-extrabold shrink-0"
              >
                Voir la carte →
              </Link>
            </div>

            <div className="space-y-3">
              {topTalents.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 hover:border-brand-300 hover:bg-emerald-50/40 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={t.avatarUrl || ""}
                        alt={t.fullName}
                        loading="lazy"
                        decoding="async"
                        className="h-11 w-11 rounded-full object-cover ring-2 ring-emerald-100"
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
                        {t.isVerified && <CheckCircle2 className="h-3.5 w-3.5 text-brand-600 shrink-0" />}
                      </p>
                      <p className="text-xs font-semibold text-brand-700 truncate">
                        {t.talentProfile?.title}
                      </p>
                      <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span className="truncate">
                          {t.city}, {t.neighborhood}
                        </span>
                        <span className="flex items-center gap-0.5 font-bold text-slate-700 shrink-0">
                          <Star className="h-3 w-3 fill-brand-600 text-brand-600" />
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
                      className="btn-modern btn-primary btn-sheen mt-1 inline-block rounded-xl px-3.5 py-1.5 text-[11px] font-extrabold"
                    >
                      Voir profil
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Latest Open Needs & Offers */}
          <div className="card-premium rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4 gap-2">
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
                className="btn-modern btn-glass rounded-full px-3 py-1 text-xs font-extrabold shrink-0"
              >
                Tout voir →
              </Link>
            </div>

            <div className="space-y-3">
              {latestRequests.map((req) => {
                const isOffer = req.kind === "OFFRE";
                return (
                  <Link
                    key={req.id}
                    href={`/offres?selected=${req.id}`}
                    prefetch={false}
                    className="block rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 hover:border-brand-300 hover:bg-emerald-50/40 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold shrink-0 ${
                            isOffer
                              ? "bg-slate-900 text-white border border-slate-900"
                              : "bg-emerald-100 text-emerald-900 border border-emerald-300"
                          }`}
                        >
                          {isOffer ? "Offre" : "Besoin"}
                        </span>
                        <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1">
                          {req.title}
                        </h3>
                      </div>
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
                      {req._count.likes > 0 && (
                        <span className="flex items-center gap-1 text-rose-600 font-bold">
                          <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
                          {req._count.likes}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-brand-700">
                        Budget : {formatFCFA(req.budgetMin)} – {formatFCFA(req.budgetMax)}
                      </span>
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                        Ouvrir &amp; contacter →
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
