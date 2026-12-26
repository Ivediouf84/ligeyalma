"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Smartphone, ExternalLink, Share, Loader2 } from "lucide-react";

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
  const [showIosGuide, setShowIosGuide] = useState(false);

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
    <main className="flex-1 flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-7 sm:p-8 shadow-2xl border border-emerald-200/80 text-center space-y-6">
        <div className="mx-auto h-24 w-24 rounded-full bg-white p-1.5 shadow-lg ring-4 ring-emerald-500/25">
          <img
            src="/icons/icon-192.png?v=3"
            alt="Logo Ligéyalma"
            className="h-full w-full rounded-full object-cover"
          />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Ligéyalma
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-500">
            Application officielle Sénégal • 4,5 Mo • Gratuite
          </p>
        </div>

        {/* Single Big Direct Install Button */}
        {isIos ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setShowIosGuide(true)}
              className="btn-modern btn-primary btn-sheen w-full inline-flex items-center justify-center gap-2.5 rounded-2xl font-black text-base sm:text-lg py-4 px-6 shadow-glow"
            >
              <Download className="h-5 w-5" />
              <span>Installer Ligéyalma</span>
            </button>

            {showIosGuide && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-left text-xs text-slate-800 space-y-1.5">
                {isInApp ? (
                  <>
                    <p>
                      <strong>1.</strong> Touchez <strong>•••</strong> en bas/haut puis{" "}
                      <strong>« Ouvrir dans Safari »</strong>.
                    </p>
                    <p>
                      <strong>2.</strong> Appuyez sur{" "}
                      <Share className="inline h-3.5 w-3.5 text-brand-600 -mt-0.5" />{" "}
                      <strong>Partager → Sur l&apos;écran d&apos;accueil</strong>.
                    </p>
                  </>
                ) : (
                  <p>
                    Appuyez sur{" "}
                    <Share className="inline h-3.5 w-3.5 text-brand-600 -mt-0.5" />{" "}
                    <strong>Partager → Sur l&apos;écran d&apos;accueil → Ajouter</strong>.
                  </p>
                )}
              </div>
            )}
          </div>
        ) : deferredPrompt && !isInApp ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleNativePwaInstall}
              disabled={installingPwa}
              className="btn-modern btn-primary btn-sheen w-full inline-flex items-center justify-center gap-2.5 rounded-2xl font-black text-base sm:text-lg py-4 px-6 shadow-glow disabled:opacity-75"
            >
              {installingPwa ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Download className="h-5 w-5" />
              )}
              <span>{installingPwa ? "Installation..." : "Installer Ligéyalma"}</span>
            </button>

            <a
              href="/download/ligeyalma.apk"
              download="Ligeyalma.apk"
              onClick={() => setApkStarted(true)}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Ou télécharger le fichier APK (4,5 Mo)</span>
            </a>
          </div>
        ) : (
          <div className="space-y-3">
            <a
              href="/download/ligeyalma.apk"
              download="Ligeyalma.apk"
              onClick={() => setApkStarted(true)}
              className="btn-modern btn-primary btn-sheen w-full inline-flex items-center justify-center gap-2.5 rounded-2xl font-black text-base sm:text-lg py-4 px-6 shadow-glow"
            >
              <Download className="h-5 w-5" />
              <span>Installer Ligéyalma</span>
            </a>

            {apkStarted && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-left text-xs text-emerald-950 space-y-1">
                <p className="font-extrabold text-brand-700">Téléchargement démarré !</p>
                <p>
                  Ouvrez <strong>Ligeyalma.apk</strong> dans vos notifications puis touchez{" "}
                  <strong>« Installer »</strong>.
                </p>
              </div>
            )}

            {isAndroid && isInApp && (
              <a
                href={CHROME_INTENT_URL}
                className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Ouvrir dans Google Chrome</span>
              </a>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100">
          <Link
            href="/inscription"
            className="text-xs font-bold text-slate-400 hover:text-brand-700 transition"
          >
            Ouvrir sans installer →
          </Link>
        </div>
      </div>
    </main>
  );
}
