"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Download,
  Smartphone,
  CheckCircle2,
  X,
  Share,
  MoreVertical,
  Loader2,
  BellRing,
  Sparkles,
  ExternalLink,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    __ligeyalmaInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const SKIPPED_GATE_SESSION_KEY = "ligeyalma_install_gate_skipped_v2";
const REMINDER_REAPPEAR_MS = 35_000;

export function InstallAppGate() {
  const pathname = usePathname();
  // "none" (already installed/standalone or hydrating) | "gate" (full-screen prompt before web) | "reminder" (recurring floating box)
  const [stage, setStage] = useState<"none" | "gate" | "reminder">("none");
  const [reminderSnoozed, setReminderSnoozed] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);

  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const isStandaloneRef = useRef(false);
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Ensure Service Worker is registered immediately
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    // Detect standalone PWA OR Android Play Store TWA — NEVER prompt inside the already-installed app!
    const isTwa =
      typeof document !== "undefined" && document.referrer.startsWith("android-app://");
    const isStandalone =
      isTwa ||
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);

    isStandaloneRef.current = isStandalone;
    if (isStandalone) {
      setStage("none");
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice =
      /iphone|ipad|ipod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(iosDevice);
    setIsAndroid(/android/.test(ua));
    setIsInAppBrowser(/fban|fbav|instagram|whatsapp|tiktok|snapchat|line\/|wv\)/.test(ua));

    // Pick up early beforeinstallprompt captured before React hydration
    if (window.__ligeyalmaInstallPrompt) {
      promptRef.current = window.__ligeyalmaInstallPrompt;
      setDeferredPrompt(window.__ligeyalmaInstallPrompt);
    }

    // Show full-screen install gate on entry BEFORE opening the web app.
    // If user already clicked "Passer" in this tab session, show the recurring reminder box directly.
    let skippedGateThisSession = false;
    try {
      skippedGateThisSession = sessionStorage.getItem(SKIPPED_GATE_SESSION_KEY) === "1";
    } catch {
      skippedGateThisSession = false;
    }

    setStage(skippedGateThisSession ? "reminder" : "gate");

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
      window.__ligeyalmaInstallPrompt = null;
      promptRef.current = null;
      setDeferredPrompt(null);
      setShowManualSteps(false);
      setStage("none");
      isStandaloneRef.current = true;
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

  // Re-display the recurring reminder box on EVERY route navigation after clicking "Passer"
  useEffect(() => {
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      if (!isStandaloneRef.current && stage === "reminder") {
        setReminderSnoozed(false);
      }
    }
  }, [pathname, stage]);

  // Also bring the reminder box back automatically after 35s if temporarily closed on the same page
  useEffect(() => {
    if (stage !== "reminder" || !reminderSnoozed || isStandaloneRef.current) return;
    const timer = window.setTimeout(() => {
      setReminderSnoozed(false);
    }, REMINDER_REAPPEAR_MS);
    return () => window.clearTimeout(timer);
  }, [stage, reminderSnoozed]);

  const triggerNativeInstall = async (bip: BeforeInstallPromptEvent) => {
    await bip.prompt();
    const choice = await bip.userChoice;
    window.__ligeyalmaInstallPrompt = null;
    promptRef.current = null;
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") {
      setShowManualSteps(false);
      setStage("none");
      isStandaloneRef.current = true;
    } else {
      // User dismissed native dialog -> move to recurring reminder box
      try {
        sessionStorage.setItem(SKIPPED_GATE_SESSION_KEY, "1");
      } catch {}
      setShowManualSteps(false);
      setStage("reminder");
      setReminderSnoozed(false);
    }
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      // 1. If native OS install prompt is already captured, trigger immediately!
      const current = promptRef.current || window.__ligeyalmaInstallPrompt || deferredPrompt;
      if (current) {
        await triggerNativeInstall(current);
        return;
      }

      // 2. If Chrome/Android is still finishing SW/manifest readiness, wait briefly (up to 1.6s)
      if (!isIos) {
        const waitedPrompt = await new Promise<BeforeInstallPromptEvent | null>((resolve) => {
          const timeout = window.setTimeout(() => {
            window.removeEventListener("ligeyalma-install-ready", onReady);
            window.removeEventListener("beforeinstallprompt", onBip);
            resolve(promptRef.current || window.__ligeyalmaInstallPrompt || null);
          }, 1600);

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

      // 3. Fallback visual guide for iOS Safari / WhatsApp in-app browser / browsers blocking auto prompt
      setShowManualSteps(true);
    } catch {
      setShowManualSteps(true);
    } finally {
      setInstalling(false);
    }
  };

  const handleSkipToWeb = () => {
    try {
      sessionStorage.setItem(SKIPPED_GATE_SESSION_KEY, "1");
    } catch {}
    setShowManualSteps(false);
    setStage("reminder");
    setReminderSnoozed(false);
  };

  const handleTemporarilyHideReminder = () => {
    setReminderSnoozed(true);
  };

  if (stage === "none" || pathname === "/installer") return null;

  const chromeIntentHref =
    "intent://ligeyalma.netlify.app/?install=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fligeyalma.netlify.app%2Fdownload%2Fligeyalma.apk;end";

  // Full-screen install prompt (initial gate BEFORE web app, or when user taps "Installer" on reminder for manual guide)
  if (stage === "gate" || showManualSteps) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-ligeyalma-title"
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
      >
        <div className="relative w-full max-w-md rounded-3xl bg-white shadow-2xl border border-emerald-200 overflow-hidden animate-fade-in-up">
          {/* Top Forest Green Banner */}
          <div className="bg-gradient-to-br from-[#042412] via-[#0d5e2d] to-[#16a34a] px-6 pt-6 pb-5 text-center text-white relative">
            <button
              type="button"
              onClick={handleSkipToWeb}
              aria-label="Passer et ouvrir dans le web"
              className="absolute top-3.5 right-3.5 h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto h-20 w-20 sm:h-24 sm:w-24 rounded-full bg-white p-1 shadow-xl ring-4 ring-amber-300/40">
              <img
                src="/icons/icon-192.png?v=3"
                alt="Logo Ligéyalma"
                className="h-full w-full rounded-full object-cover"
              />
            </div>

            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/45 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200">
              <Sparkles className="h-3 w-3" />
              Application officielle Sénégal • 100 % gratuite
            </span>

            <h1
              id="install-ligeyalma-title"
              className="mt-2 text-lg sm:text-xl font-black tracking-tight"
            >
              Installer l&apos;application Ligéyalma
            </h1>
            <p className="mt-0.5 text-xs font-medium text-emerald-100">
              Connecter • Trouver • Réussir
            </p>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 space-y-4">
            {!showManualSteps ? (
              <>
                <p className="text-xs sm:text-sm text-slate-600 text-center leading-relaxed">
                  Installez <strong>Ligéyalma</strong> directement sur votre écran d&apos;accueil
                  avant d&apos;ouvrir l&apos;application pour recevoir vos messages et offres en
                  temps réel.
                </p>

                <div className="space-y-2 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-3.5 text-xs text-slate-700">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                    <span>Icône Ligéyalma en 1 clic sur votre téléphone ou PC</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <BellRing className="h-4 w-4 text-brand-600 shrink-0" />
                    <span>Alertes messages, offres &amp; besoins même app fermée</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                    <span>Ultra-léger, gratuit et rapide sans passer par le store</span>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  {isAndroid && isInAppBrowser ? (
                    <>
                      <a
                        href="/download/ligeyalma.apk"
                        download="Ligeyalma.apk"
                        className="btn-modern btn-primary btn-sheen w-full inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-sm py-3.5 px-5"
                      >
                        <Download className="h-4.5 w-4.5" />
                        <span>Installer l&apos;APK Android (4,5 Mo)</span>
                      </a>

                      <a
                        href={chromeIntentHref}
                        className="btn-modern w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-brand-700 font-extrabold text-xs py-3 px-4"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span>Ouvrir dans Chrome (installation 1 clic)</span>
                      </a>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleInstall}
                        disabled={installing}
                        className="btn-modern btn-primary btn-sheen w-full inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-sm py-3.5 px-5 disabled:opacity-75"
                      >
                        {installing ? (
                          <Loader2 className="h-4.5 w-4.5 animate-spin" />
                        ) : (
                          <Download className="h-4.5 w-4.5" />
                        )}
                        <span>
                          {installing
                            ? "Installation en cours..."
                            : deferredPrompt
                            ? "Installer maintenant"
                            : "Installer l'application"}
                        </span>
                      </button>

                      {isAndroid && (
                        <a
                          href="/download/ligeyalma.apk"
                          download="Ligeyalma.apk"
                          className="btn-modern w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-brand-700 font-bold text-xs py-2.5 px-4"
                        >
                          <Smartphone className="h-4 w-4" />
                          <span>Télécharger le fichier APK Android (4,5 Mo)</span>
                        </a>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={handleSkipToWeb}
                    className="btn-modern w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs py-3 px-4"
                  >
                    <span>Passer (ouvrir dans le web)</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-brand-700 font-extrabold text-sm">
                  <Smartphone className="h-5 w-5 shrink-0" />
                  <span>
                    {isIos
                      ? "Installer sur iPhone / iPad (Safari)"
                      : isInAppBrowser
                      ? "Ouvrir dans Chrome pour installer"
                      : "Installer en 2 secondes"}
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
                ) : isInAppBrowser ? (
                  <div className="space-y-3">
                    {isAndroid && (
                      <div className="space-y-2">
                        <a
                          href="/download/ligeyalma.apk"
                          download="Ligeyalma.apk"
                          className="btn-modern btn-primary w-full inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold text-sm py-3 px-4"
                        >
                          <Download className="h-4 w-4" />
                          <span>Télécharger l&apos;APK directement (4,5 Mo)</span>
                        </a>
                        <a
                          href={chromeIntentHref}
                          className="btn-modern w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 text-brand-700 font-bold text-xs py-2.5 px-4"
                        >
                          <ExternalLink className="h-4 w-4" />
                          <span>Ouvrir dans Google Chrome</span>
                        </a>
                      </div>
                    )}
                    <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200">
                      <li className="flex items-start gap-2">
                        <span className="font-extrabold text-brand-700">1.</span>
                        <span>
                          Appuyez sur les 3 points{" "}
                          <MoreVertical className="inline h-3.5 w-3.5 text-slate-700 -mt-0.5" /> en
                          haut à droite → <strong>« Ouvrir dans Chrome / le navigateur »</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-extrabold text-brand-700">2.</span>
                        <span>
                          Puis appuyez sur <strong>« Installer l&apos;application »</strong> !
                        </span>
                      </li>
                    </ol>
                  </div>
                ) : (
                  <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200">
                    <li className="flex items-start gap-2">
                      <span className="font-extrabold text-brand-700">1.</span>
                      <span>
                        Sur <strong>téléphone Android</strong> : ouvrez le menu{" "}
                        <MoreVertical className="inline h-3.5 w-3.5 text-slate-700 -mt-0.5" /> de
                        Chrome → <strong>« Installer l&apos;application »</strong> ou{" "}
                        <strong>« Ajouter à l&apos;écran d&apos;accueil »</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-extrabold text-brand-700">2.</span>
                      <span>
                        Sur <strong>ordinateur</strong> : cliquez sur l&apos;icône{" "}
                        <strong>Installer</strong> à droite de la barre d&apos;adresse.
                      </span>
                    </li>
                  </ol>
                )}

                <button
                  type="button"
                  onClick={handleSkipToWeb}
                  className="btn-modern btn-primary w-full rounded-2xl font-extrabold text-sm py-3 px-4"
                >
                  Passer et continuer sur le web
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Stage === "reminder": Recurring floating Install Box after clicking "Passer"
  if (reminderSnoozed) return null;

  return (
    <div
      role="region"
      aria-label="Rappel d'installation de l'application Ligéyalma"
      className="fixed bottom-16 left-2.5 right-2.5 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[375px] z-[9990] animate-fade-in-up"
    >
      <div className="relative rounded-2xl bg-gradient-to-r from-[#063218] via-[#0c5c2c] to-[#148640] p-3 text-white shadow-[0_14px_34px_-8px_rgba(4,37,18,0.65)] border border-emerald-300/45 flex items-center gap-2.5">
        <div className="h-11 w-11 rounded-xl bg-white p-0.5 shrink-0 shadow-sm ring-2 ring-amber-300/60">
          <img
            src="/icons/icon-192.png?v=3"
            alt="Ligéyalma"
            className="h-full w-full rounded-[10px] object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-black text-white leading-tight truncate">
            Installer l&apos;app Ligéyalma
          </p>
          <p className="text-[10px] text-emerald-100/95 leading-snug line-clamp-1 mt-0.5">
            Rapide, 1 clic &amp; alertes même fermée
          </p>
        </div>

        <button
          type="button"
          onClick={handleInstall}
          disabled={installing}
          className="btn-modern btn-gold btn-outline-ink btn-sheen inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11px] font-extrabold whitespace-nowrap shrink-0 disabled:opacity-75"
        >
          {installing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          <span>Installer</span>
        </button>

        <button
          type="button"
          onClick={handleTemporarilyHideReminder}
          aria-label="Masquer temporairement le rappel"
          className="h-7 w-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0 transition"
          title="Masquer un instant"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
