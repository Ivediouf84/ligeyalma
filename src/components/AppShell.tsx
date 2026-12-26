"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  MapPin,
  Handshake,
  Briefcase,
  Sparkles,
  MessageSquare,
  Heart,
  Crown,
  UserCircle,
  LogOut,
  Search,
  Bell,
  Menu,
  X,
  PlusCircle,
  LogIn,
  UserPlus,
  HelpCircle,
  ShieldCheck,
  Megaphone,
  AlertTriangle,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { AppFooter } from "./AppFooter";
import { useAuth } from "./AuthContext";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    loading: authLoading,
    unreadMessages,
    pendingProposals,
    unreadLikes,
    unreadDomainListings,
    favoritesCount,
    quota,
    notificationPermission,
    enableNotifications,
    loginDemo,
    logout,
  } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifBannerDismissed, setNotifBannerDismissed] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [demoLoading, setDemoLoading] = useState(false);
  const [appSettings, setAppSettings] = useState<{
    maintenanceMode: boolean;
    maintenanceMessage: string;
    globalAnnouncement: string;
  } | null>(null);

  React.useEffect(() => {
    if (pathname === "/installer") return;
    const CACHE_KEY = "ligeyalma_settings_cache_v1";
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts: number; data: typeof appSettings };
        if (parsed.data && Date.now() - parsed.ts < 5 * 60 * 1000) {
          setAppSettings(parsed.data);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        const next = d.settings || null;
        setAppSettings(next);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: next }));
        } catch {}
      })
      .catch(() => {});
  }, []);

  const navItems = [
    { href: "/", label: "Accueil", icon: LayoutDashboard },
    { href: "/carte-talents", label: "Carte talents", icon: MapPin },
    { href: "/carte-recruteurs", label: "Carte recruteurs", icon: Handshake },
    {
      href: "/offres",
      label: "Offres & Besoins",
      icon: Briefcase,
      badge:
        pendingProposals + unreadLikes + unreadDomainListings > 0
          ? pendingProposals + unreadLikes + unreadDomainListings
          : undefined,
    },
    { href: "/matching", label: "Wuutal ligeykat", icon: Sparkles },
    {
      href: "/messages",
      label: "Messages",
      icon: MessageSquare,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
    },
    {
      href: "/favoris",
      label: "Favoris",
      icon: Heart,
      badge: favoritesCount > 0 ? favoritesCount : undefined,
      badgeGreen: true,
    },
    ...(!authLoading && !user?.isAdmin
      ? [{ href: "/abonnement", label: "Abonnement", icon: Crown }]
      : []),
    { href: "/profil", label: "Mon profil", icon: UserCircle },
    ...(user?.isAdmin
      ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }]
      : []),
  ];

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push("/inscription");
      return;
    }
    const target = pathname.includes("recruteur") ? "/carte-recruteurs" : "/carte-talents";
    router.push(`${target}?q=${encodeURIComponent(globalQuery.trim())}`);
  };

  const handleQuickDemo = async () => {
    setDemoLoading(true);
    await loginDemo();
    setDemoLoading(false);
    router.refresh();
  };

  if (pathname === "/installer") {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#042412] via-[#0a4c25] to-[#16a34a] px-4 py-6">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#dcf5e5] via-[#e8f9ee] to-[#d4f2df] overflow-x-hidden">
      {/* Top Navbar — modern glassmorphic & 100% responsive on 320px+ mobile screens */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/90 backdrop-blur-md border-b border-emerald-900/10 shadow-xs">
        <div className="h-full px-2.5 sm:px-4 lg:px-5 flex items-center justify-between gap-1.5 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="btn-modern lg:hidden p-2 rounded-xl text-slate-700 hover:bg-emerald-50 hover:text-brand-700 shrink-0"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/" className="shrink-0">
              <BrandLogo />
            </Link>
          </div>

          {/* Center Search Bar */}
          <form
            onSubmit={handleGlobalSearch}
            className="hidden md:flex flex-1 max-w-xl items-center bg-slate-100/90 border border-slate-200/90 rounded-2xl px-4 py-2 focus-within:bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 transition shadow-inner"
          >
            <Search className="h-4 w-4 text-slate-400 mr-2.5 shrink-0" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Rechercher un métier, un artisan, un recruteur, un quartier..."
              className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </form>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href={isAuthenticated ? "/offres?publier=besoin" : "/inscription"}
              prefetch={false}
              className="btn-modern btn-gold btn-outline-ink btn-sheen hidden xl:inline-flex items-center gap-1.5 rounded-full text-xs font-extrabold px-4 py-2 whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Publier un besoin</span>
            </Link>

            {isAuthenticated && (() => {
              const offresAlerts = pendingProposals + unreadLikes + unreadDomainListings;
              const totalAlerts = unreadMessages + offresAlerts;
              const bellHref =
                unreadMessages > 0 ? "/messages" : offresAlerts > 0 ? "/offres" : "/messages";
              return (
                <Link
                  href={bellHref}
                  prefetch={false}
                  className={`btn-modern relative p-2 rounded-full ${
                    totalAlerts > 0
                      ? "bg-rose-50 text-rose-600 hover:bg-rose-100 ring-1 ring-rose-200"
                      : "text-slate-600 hover:bg-emerald-50 hover:text-brand-700"
                  }`}
                  title={
                    totalAlerts > 0
                      ? `${unreadMessages} message(s) • ${pendingProposals} devis • ${unreadLikes} J'aime • ${unreadDomainListings} nouvelle(s) annonce(s)`
                      : "Messages, devis, J'aime, offres & besoins"
                  }
                >
                  <Bell className={`h-5 w-5 ${totalAlerts > 0 ? "animate-bounce" : ""}`} />
                  {totalAlerts > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white ring-2 ring-white shadow-sm">
                      {totalAlerts > 99 ? "99+" : totalAlerts}
                    </span>
                  )}
                </Link>
              );
            })()}

            {user ? (
              <Link
                href="/profil"
                prefetch={false}
                className="btn-modern flex items-center gap-2 pl-1 pr-1.5 sm:pl-1.5 sm:pr-3 py-1 rounded-full hover:bg-emerald-50/80 border border-transparent hover:border-brand-200"
              >
                <div className="relative shrink-0">
                  <img
                    src={user.avatarUrl || ""}
                    alt={user.fullName}
                    className="h-8 w-8 sm:h-9 sm:w-9 rounded-full object-cover ring-2 ring-brand-500/40"
                  />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-bold text-slate-900">{user.fullName}</p>
                  <p className="text-[11px] text-slate-500">
                    {user.city} •{" "}
                    {user.isAdmin
                      ? "Administrateur"
                      : user.plan === "ENTREPRISE_5000"
                      ? "Entreprise 5 000 F"
                      : user.plan === "PASS_2000_5M"
                      ? "Pass 5 mois 2 000 F"
                      : user.plan === "TALENT_1000"
                      ? "Travailleur 1 000 F"
                      : user.plan === "PARTICULIER_1000"
                      ? "Particulier 1 000 F"
                      : "Gratuit"}
                  </p>
                </div>
              </Link>
            ) : isAuthenticated ? (
              <Link
                href="/profil"
                prefetch={false}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full bg-emerald-50/80 border border-brand-200/60"
                aria-label="Mon profil"
              >
                <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-emerald-200/80 animate-pulse" />
                <span className="hidden sm:block h-3 w-20 rounded bg-emerald-200/80 animate-pulse" />
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
                  <button
                    onClick={handleQuickDemo}
                    disabled={demoLoading}
                    className="btn-modern hidden sm:inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs font-semibold px-3 py-2"
                  >
                    <span>{demoLoading ? "Connexion..." : "Essayer Démo"}</span>
                  </button>
                )}
                <Link
                  href="/connexion"
                  className="btn-modern btn-dark btn-sheen inline-flex items-center gap-1 sm:gap-1.5 rounded-full text-[11px] sm:text-xs font-extrabold px-3 sm:px-4 py-1.5 sm:py-2 whitespace-nowrap"
                >
                  <LogIn className="hidden sm:inline h-3.5 w-3.5 text-emerald-300" />
                  <span>Connexion</span>
                </Link>
                <Link
                  href="/inscription"
                  className="btn-modern btn-primary btn-sheen inline-flex items-center gap-1 sm:gap-1.5 rounded-full text-[11px] sm:text-xs font-extrabold px-3 sm:px-4 py-1.5 sm:py-2 whitespace-nowrap"
                >
                  <UserPlus className="hidden sm:inline h-3.5 w-3.5" />
                  <span>Inscription</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body with Deep Forest Green Sidebar */}
      <div className="flex-1 flex relative min-w-0">
        {/* Mobile Backdrop */}
        {mobileOpen && (
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          />
        )}

        {/* Sidebar matching Ligéyalma mockups */}
        <aside
          className={`fixed lg:sticky top-14 bottom-14 lg:top-16 lg:bottom-0 lg:h-[calc(100vh-4rem)] left-0 z-30 w-64 shrink-0 bg-gradient-to-b from-[#062514] via-[#052011] to-[#03150b] text-white flex flex-col justify-between transition-transform duration-200 overflow-y-auto ${
            mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="p-2.5 space-y-0.5">
            <div className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300/60">
              Navigation Sénégal
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const targetHref = !isAuthenticated && item.href !== "/" ? "/inscription" : item.href;

              return (
                <Link
                  key={item.href}
                  href={targetHref}
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-[15px] leading-snug font-semibold transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-[#16a34a] to-[#22c55e] text-white font-bold shadow-glow"
                      : "text-emerald-100/90 hover:bg-[#0c3a20] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                        item.badgeGreen
                          ? "bg-emerald-500/30 text-emerald-200"
                          : "bg-red-500 text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Déconnexion placée directement sous la liste pour que tous les éléments + Déconnexion soient visibles */}
            <div className="pt-1.5 mt-1 border-t border-emerald-800/60">
              {isAuthenticated ? (
                <button
                  onClick={async () => {
                    setMobileOpen(false);
                    await logout();
                    window.location.assign("/");
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 text-[15px] font-bold text-rose-100 transition"
                >
                  <LogOut className="h-4.5 w-4.5 shrink-0" />
                  <span>Déconnexion</span>
                </button>
              ) : (
                <Link
                  href="/inscription"
                  onClick={() => setMobileOpen(false)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-[15px] font-bold text-white transition"
                >
                  <PlusCircle className="h-4.5 w-4.5 shrink-0" />
                  <span>Créer mon compte</span>
                </Link>
              )}
            </div>
          </div>

          {/* Bottom Sidebar Footer */}
          <div className="p-2 sm:p-2.5 border-t border-emerald-900/60">
            {user && quota && !quota.isPaid ? (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200">
                  <span>Plan Gratuit</span>
                  <span>0 FCFA</span>
                </div>
                <div className="space-y-0.5 text-[10px] text-emerald-100/90">
                  <div className="flex justify-between">
                    <span>Messages</span>
                    <strong>{quota.usage.messages}/{quota.limits.messages}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Publications / mois</span>
                    <strong>{quota.usage.publications}/{quota.limits.publications}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Devis envoyés</span>
                    <strong>{quota.usage.proposals}/{quota.limits.proposals}</strong>
                  </div>
                </div>
                <Link
                  href="/abonnement"
                  onClick={() => setMobileOpen(false)}
                  className="btn-modern btn-gold btn-sheen block w-full text-center rounded-xl font-extrabold text-[11px] py-1.5"
                >
                  Débloquer l&apos;illimité →
                </Link>
              </div>
            ) : (
              <div className="rounded-xl bg-gradient-to-br from-emerald-900/70 to-emerald-950/90 border border-emerald-700/40 p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                  <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>Ensemble pour l&apos;emploi</span>
                </div>
                <p className="mt-1 text-[10px] text-emerald-100/75 leading-relaxed">
                  {user?.isAdmin
                    ? "Mode Administrateur Ligéyalma Sénégal — Contrôle total activé."
                    : "Gratuit : 3 pubs/mois • Plan 1 000 F : 10 pubs/mois • Entreprise 5 000 F : illimité."}
                </p>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-5 pb-20 lg:pb-6 overflow-x-hidden">
          {user && notificationPermission === "default" && !notifBannerDismissed && (
            <div className="mb-3 rounded-xl bg-white/95 border border-brand-200 px-3.5 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="h-4 w-4 text-brand-600 shrink-0" />
                <span className="font-semibold text-slate-700">
                  Activez les notifications pour être alerté dès qu&apos;un message arrive (même
                  application fermée).
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await enableNotifications();
                    setNotifBannerDismissed(true);
                  }}
                  className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-extrabold px-3 py-1.5 transition"
                >
                  Activer
                </button>
                <button
                  type="button"
                  onClick={() => setNotifBannerDismissed(true)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                  aria-label="Fermer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {appSettings?.globalAnnouncement && (
            <div className="mb-4 rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs font-bold text-amber-950 flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-amber-600 shrink-0" />
              <span>{appSettings.globalAnnouncement}</span>
            </div>
          )}

          {appSettings?.maintenanceMode &&
          !user?.isAdmin &&
          !pathname.startsWith("/connexion") &&
          !pathname.startsWith("/admin") ? (
            <div className="max-w-lg mx-auto mt-14 rounded-2xl bg-white p-8 border border-amber-300 shadow-card text-center space-y-3">
              <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto" />
              <h1 className="text-xl font-extrabold text-slate-900">
                Maintenance en cours sur Ligéyalma
              </h1>
              <p className="text-sm text-slate-600">{appSettings.maintenanceMessage}</p>
              <Link
                href="/connexion"
                className="inline-block mt-2 text-xs font-bold text-brand-700 hover:underline"
              >
                Accès administrateur →
              </Link>
            </div>
          ) : (
            <>
              {children}
              <AppFooter />
            </>
          )}
        </main>
      </div>

      {/* Barre de navigation rapide mobile (style application native Android / iOS) */}
      <nav
        aria-label="Navigation rapide mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-emerald-900/10 shadow-[0_-4px_20px_rgba(6,37,20,0.08)] pb-safe"
      >
        <div className="grid grid-cols-5 h-14">
          {[
            { href: "/", label: "Accueil", icon: LayoutDashboard },
            { href: "/carte-talents", label: "Carte", icon: MapPin },
            {
              href: "/offres",
              label: "Offres",
              icon: Briefcase,
              badge:
                pendingProposals + unreadLikes + unreadDomainListings > 0
                  ? pendingProposals + unreadLikes + unreadDomainListings
                  : undefined,
            },
            {
              href: "/messages",
              label: "Messages",
              icon: MessageSquare,
              badge: unreadMessages > 0 ? unreadMessages : undefined,
            },
            { href: "/profil", label: "Profil", icon: UserCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive =
              tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            const targetHref = !isAuthenticated && tab.href !== "/" ? "/inscription" : tab.href;
            return (
              <Link
                key={tab.href}
                href={targetHref}
                prefetch={false}
                className={`flex flex-col items-center justify-center gap-0.5 relative transition-all active:scale-95 ${
                  isActive ? "text-brand-700 font-extrabold" : "text-slate-500 font-semibold"
                }`}
              >
                <span
                  className={`relative flex items-center justify-center rounded-2xl px-3 py-1 transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-emerald-100 to-brand-100 text-brand-700 shadow-xs"
                      : "hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`h-4.5 w-4.5 ${isActive ? "text-brand-700 stroke-[2.4]" : ""}`} />
                  {tab.badge !== undefined && (
                    <span className="absolute -top-1 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-extrabold text-white ring-2 ring-white shadow-xs">
                      {tab.badge > 99 ? "99+" : tab.badge}
                    </span>
                  )}
                </span>
                <span className="text-[10px] leading-none">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
