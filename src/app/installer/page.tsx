"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  CheckCircle2,
  Share,
  MoreVertical,
  Loader2,
  Sparkles,
  ExternalLink,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const CHROME_INTENT_URL =
  "intent://ligeyalma.netlify.app/installer?from=fb#Intent;scheme=https;package=com.android.chrome;end";

export default function InstallerPage() {
  const [isAndroid, setIsAndroid] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isInApp, setIsInApp] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    if (isStandalone) {
      setInstalled(true);
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(ios);
    setIsAndroid(/android/.test(ua));
    setIsInApp(/fban|fbav|instagram|whatsapp|tiktok|snapchat|line\/|wv\)/.test(ua));

    if (window.__ligeyalmaInstallPrompt) {
      promptRef.current = window.__ligeyalmaInstallPrompt;
      setDeferredPrompt(window.__ligeyalmaInstallPrompt);
    }

    const onReady = () => {
      if (window.__ligeyalmaInstallPrompt) {
        promptRef.current = window.__ligeyalmaInstallPrompt;
        setDeferredPrompt(window.__ligeyalmaInstallPrompt);
      }
    };

    const onBip = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      window.__ligeyalmaInstallPrompt = bip;
      promptRef.current = bip;
      setDeferredPrompt(bip);
    };

    const onInstalled = () => {
      setInstalled(true);
      setShowManualSteps(false);
    };

    window.addEventListener("ligeyalma-install-ready", onReady);
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("ligeyalma-install-ready", onReady);
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerPrompt = async (bip: BeforeInstallPromptEvent) => {
    await bip.prompt();
    const choice = await bip.userChoice;
    window.__ligeyalmaInstallPrompt = null;
    promptRef.current = null;
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") {
      setInstalled(true);
      setShowManualSteps(false);
    } else {
      setShowManualSteps(true);
    }
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const current = promptRef.current || window.__ligeyalmaInstallPrompt || deferredPrompt;
      if (current) {
        await triggerPrompt(current);
        return;
      }

      if (isAndroid && isInApp) {
        window.location.href = CHROME_INTENT_URL;
        window.setTimeout(() => {
          setShowManualSteps(true);
        }, 1000);
        return;
      }

      if (!isIos) {
        const waitedPrompt = await new Promise<BeforeInstallPromptEvent | null>((resolve) => {
          const timeout = window.setTimeout(() => {
            window.removeEventListener("ligeyalma-install-ready", onReady);
            window.removeEventListener("beforeinstallprompt", onBip);
            resolve(promptRef.current || window.__ligeyalmaInstallPrompt || null);
          }, 1500);

          const onReady = () => {
            if (window.__ligeyalmaInstallPrompt) {
              window.clearTimeout(timeout);
              window.removeEventListener("ligeyalma-install-ready", onReady);
              window.removeEventListener("beforeinstallprompt", onBip);
              resolve(window.__ligeyalmaInstallPrompt);
            }
          };

          const onBip = (ev: Event) => {
            ev.preventDefault();
            const bip = ev as BeforeInstallPromptEvent;
            window.__ligeyalmaInstallPrompt = bip;
            promptRef.current = bip;
            window.clearTimeout(timeout);
            window.removeEventListener("ligeyalma-install-ready", onReady);
            window.removeEventListener("beforeinstallprompt", onBip);
            resolve(bip);
          };

          window.addEventListener("ligeyalma-install-ready", onReady);
          window.addEventListener("beforeinstallprompt", onBip);
        });

        if (waitedPrompt) {
          await triggerPrompt(waitedPrompt);
          return;
        }
      }

      setShowManualSteps(true);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-emerald-200 overflow-hidden">
        {/* Banner */}
        <div className="bg-gradient-to-br from-[#042412] via-[#0d5e2d] to-[#16a34a] px-6 py-7 text-center text-white">
          <div className="mx-auto h-24 w-24 rounded-full bg-white p-1.5 shadow-xl ring-4 ring-amber-300/45">
            <img
              src="/icons/icon-192.png?v=3"
              alt="Logo Ligéyalma"
              className="h-full w-full rounded-full object-cover"
            />
          </div>

          <span className="mt-3.5 inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/45 px-3 py-0.5 text-[11px] font-extrabold text-amber-200">
            <Sparkles className="h-3 w-3" />
            Application officielle Sénégal • Gratuite
          </span>

          <h1 className="mt-2.5 text-xl sm:text-2xl font-black tracking-tight">
            Installer l&apos;application Ligéyalma
          </h1>
          <p className="mt-1 text-xs font-medium text-emerald-100">
            Connecter • Trouver • Réussir
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {installed ? (
            <div className="text-center space-y-4 py-2">
              <div className="mx-auto h-14 w-14 rounded-full bg-emerald-100 text-brand-600 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-black text-slate-900">Application installée !</h2>
                <p className="text-xs text-slate-600">
                  L&apos;icône Ligéyalma est maintenant prête sur votre écran d&apos;accueil.
                </p>
              </div>
              <Link
                href="/"
                className="btn-modern btn-primary w-full inline-flex items-center justify-center rounded-2xl font-extrabold text-sm py-3.5 px-5"
              >
                Ouvrir Ligéyalma
              </Link>
            </div>
          ) : (
            <>
              <p className="text-xs sm:text-sm text-slate-600 text-center leading-relaxed">
                Appuyez sur le bouton ci-dessous pour installer <strong>Ligéyalma</strong>{" "}
                directement sur votre écran d&apos;accueil.
              </p>

              <button
                type="button"
                onClick={handleInstall}
                disabled={installing}
                className="btn-modern btn-primary btn-sheen w-full inline-flex items-center justify-center gap-2.5 rounded-2xl font-black text-base py-4 px-6 shadow-glow disabled:opacity-75"
              >
                {installing ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : isAndroid && isInApp && !deferredPrompt ? (
                  <ExternalLink className="h-5 w-5" />
                ) : (
                  <Download className="h-5 w-5" />
                )}
                <span>
                  {installing
                    ? "Installation en cours..."
                    : isAndroid && isInApp && !deferredPrompt
                    ? "Ouvrir dans Chrome et Installer"
                    : deferredPrompt
                    ? "Installer maintenant"
                    : "Installer l'application"}
                </span>
              </button>

              {showManualSteps && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-2">
                  {isIos ? (
                    <>
                      {isInApp && (
                        <p>
                          <strong>1.</strong> Touchez <strong>•••</strong> puis{" "}
                          <strong>« Ouvrir dans Safari »</strong>.
                        </p>
                      )}
                      <p>
                        <strong>{isInApp ? "2." : "1."}</strong> Appuyez sur{" "}
                        <Share className="inline h-3.5 w-3.5 text-brand-600 -mt-0.5" />{" "}
                        <strong>Partager → Sur l&apos;écran d&apos;accueil → Ajouter</strong>.
                      </p>
                    </>
                  ) : isInApp ? (
                    <>
                      <p>
                        <strong>1.</strong> Touchez les 3 points{" "}
                        <MoreVertical className="inline h-3.5 w-3.5 text-slate-700 -mt-0.5" /> en
                        haut à droite → <strong>« Ouvrir dans Chrome / le navigateur »</strong>.
                      </p>
                      <p>
                        <strong>2.</strong> Puis appuyez sur{" "}
                        <strong>« Installer l&apos;application »</strong>.
                      </p>
                    </>
                  ) : (
                    <p>
                      Ouvrez le menu{" "}
                      <MoreVertical className="inline h-3.5 w-3.5 text-slate-700 -mt-0.5" /> de
                      votre navigateur puis touchez{" "}
                      <strong>« Installer l&apos;application »</strong> ou{" "}
                      <strong>« Ajouter à l&apos;écran d&apos;accueil »</strong>.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
