"use client";

import React, { useEffect, useState } from "react";
import { Download, Smartphone, CheckCircle2, X, Share, MoreVertical } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISSED_KEY = "ligeyalma_install_dismissed_session";
const INSTALLED_KEY = "ligeyalma_pwa_installed";

export function InstallAppGate() {
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Register lightweight Service Worker so Chrome/Android/Edge treat Ligéyalma as installable PWA
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // 2. Detect standalone (already running as installed app) or already installed
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    const alreadyInstalled = localStorage.getItem(INSTALLED_KEY) === "1";
    const dismissedThisVisit = sessionStorage.getItem(DISMISSED_KEY) === "1";

    if (isStandalone) {
      localStorage.setItem(INSTALLED_KEY, "1");
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(iosDevice);

    if (!alreadyInstalled && !dismissedThisVisit) {
      setVisible(true);
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      localStorage.setItem(INSTALLED_KEY, "1");
      setDeferredPrompt(null);
      setVisible(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          localStorage.setItem(INSTALLED_KEY, "1");
          setVisible(false);
        } else {
          // User declined the native browser dialog -> let them see the site cleanly
          sessionStorage.setItem(DISMISSED_KEY, "1");
          setVisible(false);
        }
      } catch {
        setShowManualSteps(true);
      } finally {
        setDeferredPrompt(null);
        setInstalling(false);
      }
      return;
    }

    // iOS Safari or browser where native beforeinstallprompt isn't exposed -> show 2-step guide
    setShowManualSteps(true);
  };

  const handleRefuse = () => {
    sessionStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-ligeyalma-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top Forest Green Banner */}
        <div className="bg-gradient-to-br from-[#062514] via-[#0e5a2b] to-[#16a34a] px-6 pt-7 pb-6 text-center text-white relative">
          <button
            type="button"
            onClick={handleRefuse}
            aria-label="Fermer et continuer sur le navigateur"
            className="absolute top-3.5 right-3.5 h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="mx-auto h-20 w-20 rounded-2xl bg-white p-1.5 shadow-lg ring-4 ring-white/20">
            <img
              src="/icons/icon-192.png"
              alt="Logo Ligéyalma"
              className="h-full w-full rounded-xl object-cover"
            />
          </div>

          <h1
            id="install-ligeyalma-title"
            className="mt-4 text-xl font-extrabold tracking-tight"
          >
            Installer l&apos;application Ligéyalma
          </h1>
          <p className="mt-1 text-xs font-medium text-emerald-100">
            Connecter • Trouver • Réussir — Partout au Sénégal
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {!showManualSteps ? (
            <>
              <p className="text-sm text-slate-600 text-center leading-relaxed">
                Installez <strong>Ligéyalma</strong> sur votre téléphone ou ordinateur pour un accès
                instantané avant d&apos;accéder à la page d&apos;accueil.
              </p>

              <div className="space-y-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 text-xs text-slate-700">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>Accès direct en 1 clic depuis votre écran d&apos;accueil</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>100 % gratuit, ultra-léger et rapide sur mobile</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>Restez connecté en continu à vos messages et offres</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={installing}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm py-3.5 px-5 shadow-glow transition disabled:opacity-70"
                >
                  <Download className="h-4.5 w-4.5" />
                  <span>
                    {installing
                      ? "Ouverture de l'installation..."
                      : "Installer l'application"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleRefuse}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs py-3 px-4 transition"
                >
                  <span>Refuser et continuer sur le navigateur</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-brand-700 font-extrabold text-sm">
                <Smartphone className="h-5 w-5 shrink-0" />
                <span>
                  {isIos
                    ? "Comment installer sur iPhone / Safari"
                    : "Comment installer depuis votre navigateur"}
                </span>
              </div>

              {isIos ? (
                <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200">
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">1.</span>
                    <span>
                      Appuyez sur l&apos;icône <strong>Partager</strong>{" "}
                      <Share className="inline h-3.5 w-3.5 text-brand-600 -mt-0.5" /> en bas de
                      Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">2.</span>
                    <span>
                      Faites défiler et touchez <strong>« Sur l&apos;écran d&apos;accueil »</strong>{" "}
                      puis <strong>« Ajouter »</strong>.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200">
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">1.</span>
                    <span>
                      Appuyez sur le menu{" "}
                      <MoreVertical className="inline h-3.5 w-3.5 text-slate-700 -mt-0.5" /> en haut
                      à droite de Chrome / Google.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">2.</span>
                    <span>
                      Choisissez <strong>« Installer l&apos;application »</strong> ou{" "}
                      <strong>« Ajouter à l&apos;écran d&apos;accueil »</strong>.
                    </span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={handleRefuse}
                className="w-full rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm py-3 px-4 transition"
              >
                J&apos;ai compris, accéder à la page d&apos;accueil
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
