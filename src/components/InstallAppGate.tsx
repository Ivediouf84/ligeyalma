"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Smartphone, CheckCircle2, X, Share, MoreVertical, Loader2 } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    __ligeyalmaInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const DISMISSED_KEY = "ligeyalma_install_dismissed_session";
const INSTALLED_KEY = "ligeyalma_pwa_installed";

export function InstallAppGate() {
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Ensure Service Worker is registered immediately
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    // Detect standalone OR Android Play Store TWA (never show web install banner inside installed app!)
    const isTwa = typeof document !== "undefined" && document.referrer.startsWith("android-app://");
    const isStandalone =
      isTwa ||
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    const alreadyInstalled = localStorage.getItem(INSTALLED_KEY) === "1";
    const dismissedThisVisit = sessionStorage.getItem(DISMISSED_KEY) === "1";

    if (isStandalone) {
      localStorage.setItem(INSTALLED_KEY, "1");
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice =
      /iphone|ipad|ipod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(iosDevice);

    // Pick up early beforeinstallprompt captured before React hydration!
    if (window.__ligeyalmaInstallPrompt) {
      promptRef.current = window.__ligeyalmaInstallPrompt;
      setDeferredPrompt(window.__ligeyalmaInstallPrompt);
    }

    if (!alreadyInstalled && !dismissedThisVisit) {
      setVisible(true);
    }

    const syncEarlyPrompt = () => {
      if (window.__ligeyalmaInstallPrompt) {
        promptRef.current = window.__ligeyalmaInstallPrompt;
        setDeferredPrompt(window.__ligeyalmaInstallPrompt);
      }
    };

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      window.__ligeyalmaInstallPrompt = bip;
      promptRef.current = bip;
      setDeferredPrompt(bip);
    };

    const onAppInstalled = () => {
      localStorage.setItem(INSTALLED_KEY, "1");
      window.__ligeyalmaInstallPrompt = null;
      promptRef.current = null;
      setDeferredPrompt(null);
      setVisible(false);
    };

    window.addEventListener("ligeyalma-install-ready", syncEarlyPrompt);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("ligeyalma-install-ready", syncEarlyPrompt);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const triggerNativeInstall = async (bip: BeforeInstallPromptEvent) => {
    await bip.prompt();
    const choice = await bip.userChoice;
    window.__ligeyalmaInstallPrompt = null;
    promptRef.current = null;
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") {
      localStorage.setItem(INSTALLED_KEY, "1");
      setVisible(false);
    } else {
      sessionStorage.setItem(DISMISSED_KEY, "1");
      setVisible(false);
    }
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      // 1. If native prompt is already captured, trigger real OS install immediately!
      const current = promptRef.current || window.__ligeyalmaInstallPrompt || deferredPrompt;
      if (current) {
        await triggerNativeInstall(current);
        return;
      }

      // 2. If Chrome/Android is still finishing SW/manifest check, wait briefly (up to 1.8s)
      if (!isIos) {
        const waitedPrompt = await new Promise<BeforeInstallPromptEvent | null>((resolve) => {
          const timeout = window.setTimeout(() => {
            window.removeEventListener("ligeyalma-install-ready", onReady);
            window.removeEventListener("beforeinstallprompt", onBip);
            resolve(promptRef.current || window.__ligeyalmaInstallPrompt || null);
          }, 1800);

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
          await triggerNativeInstall(waitedPrompt);
          return;
        }
      }

      // 3. Fallback guide for iOS Safari / browsers that block automatic prompt
      setShowManualSteps(true);
    } catch {
      setShowManualSteps(true);
    } finally {
      setInstalling(false);
    }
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

          <div className="mx-auto h-24 w-24 rounded-full bg-white p-1 shadow-lg ring-4 ring-white/25">
            <img
              src="/icons/icon-192.png?v=3"
              alt="Logo Ligéyalma"
              className="h-full w-full rounded-full object-cover"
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
                Installez <strong>Ligéyalma</strong> sur votre <strong>téléphone</strong> ou{" "}
                <strong>ordinateur</strong> pour y accéder directement comme une application mobile.
              </p>

              <div className="space-y-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 text-xs text-slate-700">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>Icône Ligéyalma directement sur votre écran d&apos;accueil ou bureau</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>100 % gratuit, ultra-léger et rapide sans Play Store</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>Restez connecté en continu jusqu&apos;à déconnexion manuelle</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={installing}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm py-3.5 px-5 shadow-glow transition disabled:opacity-75"
                >
                  {installing ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <Download className="h-4.5 w-4.5" />
                  )}
                  <span>
                    {installing
                      ? "Lancement de l'installation..."
                      : deferredPrompt
                      ? "Installer maintenant sur cet appareil"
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
                    ? "Installation sur iPhone / iPad (Safari)"
                    : "Installation rapide sur Chrome / Edge"}
                </span>
              </div>

              {isIos ? (
                <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200">
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">1.</span>
                    <span>
                      Appuyez sur le bouton <strong>Partager</strong>{" "}
                      <Share className="inline h-3.5 w-3.5 text-brand-600 -mt-0.5" /> en bas de
                      Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">2.</span>
                    <span>
                      Touchez <strong>« Sur l&apos;écran d&apos;accueil »</strong> puis{" "}
                      <strong>« Ajouter »</strong>.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200">
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">1.</span>
                    <span>
                      Sur <strong>ordinateur</strong> : cliquez sur l&apos;icône{" "}
                      <strong>Installer</strong> dans la barre d&apos;adresse (à droite de l&apos;URL).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-700">2.</span>
                    <span>
                      Sur <strong>téléphone Android</strong> : ouvrez le menu{" "}
                      <MoreVertical className="inline h-3.5 w-3.5 text-slate-700 -mt-0.5" /> de
                      Chrome → <strong>« Installer l&apos;application »</strong>.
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
