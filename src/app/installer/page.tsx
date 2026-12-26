"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  Smartphone,
  CheckCircle2,
  ExternalLink,
  Share,
  MoreVertical,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Loader2,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const CHROME_INTENT_URL =
  "intent://ligeyalma.netlify.app/installer?from=fb#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fligeyalma.netlify.app%2Fdownload%2Fligeyalma.apk;end";

export default function InstallerPage() {
  const [isAndroid, setIsAndroid] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [isInApp, setIsInApp] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installingPwa, setInstallingPwa] = useState(false);
  const [apkStarted, setApkStarted] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    const android = /android/.test(ua) || !ios;
    setIsIos(ios);
    setIsAndroid(android);
    setIsInApp(/fban|fbav|instagram|whatsapp|tiktok|snapchat|line\/|wv\)/.test(ua));

    if (window.__ligeyalmaInstallPrompt) {
      setDeferredPrompt(window.__ligeyalmaInstallPrompt);
    }

    const onBip = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      window.__ligeyalmaInstallPrompt = bip;
      setDeferredPrompt(bip);
    };

    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  const handleNativePwaInstall = async () => {
    const promptEvt = deferredPrompt || window.__ligeyalmaInstallPrompt;
    if (!promptEvt) return;
    setInstallingPwa(true);
    try {
      await promptEvt.prompt();
      await promptEvt.userChoice;
      window.__ligeyalmaInstallPrompt = null;
      setDeferredPrompt(null);
    } finally {
      setInstallingPwa(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-6 px-3">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-emerald-200 shadow-2xl overflow-hidden">
        {/* Header Hero */}
        <div className="bg-gradient-to-br from-[#042412] via-[#0d5e2d] to-[#16a34a] px-6 py-7 text-center text-white">
          <div className="mx-auto h-24 w-24 rounded-full bg-white p-1.5 shadow-xl ring-4 ring-amber-300/50">
            <img
              src="/icons/icon-192.png?v=3"
              alt="Ligéyalma"
              className="h-full w-full rounded-full object-cover"
            />
          </div>

          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/45 px-3 py-1 text-[11px] font-extrabold text-amber-200">
            <Sparkles className="h-3.5 w-3.5" />
            Application officielle Sénégal • 4,5 Mo • Gratuite
          </span>

          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">
            Installer Ligéyalma
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-emerald-100 font-medium">
            Connecter • Trouver • Réussir — 171 métiers autour de vous
          </p>
        </div>

        {/* Main Actions */}
        <div className="p-6 space-y-5">
          {isInApp && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 leading-relaxed">
              <p className="font-extrabold">
                Vous venez de Facebook / WhatsApp / Instagram :
              </p>
              <p className="mt-1">
                {isIos
                  ? "Appuyez sur les 3 points (…) puis sur « Ouvrir dans Safari » pour installer sur votre iPhone."
                  : "Appuyez directement sur le bouton vert ci-dessous pour télécharger et installer l'application Android sur votre téléphone."}
              </p>
            </div>
          )}

          {/* Android Primary APK + Chrome 1-Click */}
          {isAndroid && !isIos && (
            <div className="space-y-3">
              <a
                href="/download/ligeyalma.apk"
                download="Ligeyalma.apk"
                onClick={() => setApkStarted(true)}
                className="btn-modern btn-primary btn-sheen w-full inline-flex items-center justify-center gap-2.5 rounded-2xl font-extrabold text-sm sm:text-base py-4 px-5 shadow-glow"
              >
                <Download className="h-5 w-5" />
                <span>Télécharger l&apos;APK Android (Direct • 4,5 Mo)</span>
              </a>

              {apkStarted && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-950 space-y-1.5">
                  <p className="font-extrabold text-brand-700">
                    Téléchargement lancé ! Dernière étape :
                  </p>
                  <p>
                    1. Si Android affiche un message de sécurité, touchez{" "}
                    <strong>« Télécharger quand même »</strong>.
                  </p>
                  <p>
                    2. Ouvrez le fichier <strong>Ligeyalma.apk</strong> dans vos notifications puis
                    appuyez sur <strong>« Installer »</strong>.
                  </p>
                </div>
              )}

              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={handleNativePwaInstall}
                  disabled={installingPwa}
                  className="btn-modern w-full inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-brand-600 bg-emerald-50 hover:bg-emerald-100 text-brand-800 font-extrabold text-sm py-3.5 px-5"
                >
                  {installingPwa ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Smartphone className="h-4 w-4" />
                  )}
                  <span>Installation rapide via Chrome (sans APK)</span>
                </button>
              ) : isInApp ? (
                <a
                  href={CHROME_INTENT_URL}
                  className="btn-modern w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-brand-700 font-extrabold text-xs sm:text-sm py-3.5 px-4"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Ou ouvrir dans Google Chrome (1 clic)</span>
                </a>
              ) : null}
            </div>
          )}

          {/* iPhone / iPad Guide */}
          {isIos && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs sm:text-sm text-slate-700">
                <p className="font-extrabold text-slate-900 flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-brand-600" />
                  Installer Ligéyalma sur iPhone / iPad :
                </p>
                {isInApp && (
                  <p>
                    1. Touchez <strong>•••</strong> (ou l&apos;icône boussole) →{" "}
                    <strong>« Ouvrir dans Safari »</strong>.
                  </p>
                )}
                <p>
                  {isInApp ? "2." : "1."} Dans Safari, appuyez sur{" "}
                  <strong>Partager</strong>{" "}
                  <Share className="inline h-4 w-4 text-brand-600 -mt-0.5" /> en bas de l&apos;écran.
                </p>
                <p>
                  {isInApp ? "3." : "2."} Touchez{" "}
                  <strong>« Sur l&apos;écran d&apos;accueil »</strong> puis{" "}
                  <strong>« Ajouter »</strong>.
                </p>
              </div>
            </div>
          )}

          {/* Desktop Quick Notice */}
          {!isAndroid && !isIos && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-2">
              <p className="font-extrabold text-slate-900">
                Sur ordinateur ou téléphone Android :
              </p>
              <p>
                Cliquez sur l&apos;icône <strong>Installer</strong> dans la barre d&apos;adresse
                Chrome, ou téléchargez l&apos;APK Android directement via le bouton ci-dessus.
              </p>
            </div>
          )}

          {/* Trust Points */}
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-4 space-y-2 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
              <span>171 métiers sénégalais géolocalisés (Dakar et 14 régions)</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
              <span>Messages directs &amp; notifications même application fermée</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-600 shrink-0" />
              <span>Application officielle vérifiée — 0 publicité</span>
            </div>
          </div>

          {/* Direct Web Entry */}
          <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
            <Link
              href="/inscription"
              className="btn-modern flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-extrabold text-xs sm:text-sm py-3 px-4"
            >
              <span>Créer mon compte</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              className="btn-modern inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-bold text-xs py-3 px-4"
            >
              <MoreVertical className="h-3.5 w-3.5 opacity-60" />
              <span>Ouvrir le site web</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
