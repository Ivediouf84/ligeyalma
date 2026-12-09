"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Send,
  MessageSquare,
  MapPin,
  CheckCircle2,
  Phone,
  Ban,
  ShieldAlert,
  X,
  Check,
  Unlock,
  ArrowLeft,
  Bell,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";

const BLOCK_REASONS = [
  "Harcèlement",
  "Spam / Publicité non sollicitée",
  "Arnaque / Tentative de fraude",
  "Propos injurieux ou inappropriés",
  "Faux profil / Usurpation d'identité",
  "Autre",
];

interface Conversation {
  peer: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    city: string;
    neighborhood: string;
    isOnline: boolean;
    isConnected?: boolean;
    subtitle: string;
  };
  lastMessage: string;
  lastAt: string;
  unreadCount: number;
}

interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt: string;
}

interface ActivePeer {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
  city: string;
  neighborhood: string;
  isOnline: boolean;
  isConnected?: boolean;
  isVerified: boolean;
  talentProfile?: { title: string; hourlyRate: number } | null;
  recruiterProfile?: { companyName: string; sector: string } | null;
}

interface BlockStatus {
  blockedByMe: boolean;
  blockedByPeer: boolean;
  reason: string | null;
}

function MessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlPeerId = searchParams.get("peerId");
  const {
    user,
    quota,
    unreadMessages,
    notificationPermission,
    enableNotifications,
    refreshUser,
  } = useAuth();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activePeer, setActivePeer] = useState<ActivePeer | null>(null);
  const [blockStatus, setBlockStatus] = useState<BlockStatus>({
    blockedByMe: false,
    blockedByPeer: false,
    reason: null,
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(urlPeerId);
  const [loadingList, setLoadingList] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [infoToast, setInfoToast] = useState<string | null>(null);

  // Block modal state
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [blockDetails, setBlockDetails] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const hasLoadedListRef = useRef(false);
  const requestSeqRef = useRef(0);
  const refreshUserRef = useRef(refreshUser);
  refreshUserRef.current = refreshUser;

  const userId = user?.id ?? null;

  // Sync URL ?peerId=... when navigating from a profile or offer "Contacter" button
  useEffect(() => {
    setSelectedPeerId(urlPeerId);
  }, [urlPeerId]);

  const loadChat = useCallback(
    async (silent = false, shouldRefreshAuth = false) => {
      if (!userId) return;
      const reqId = ++requestSeqRef.current;
      if (!silent && !hasLoadedListRef.current) {
        setLoadingList(true);
      }
      try {
        const qs = selectedPeerId ? `?peerId=${encodeURIComponent(selectedPeerId)}` : "";
        const res = await fetch(`/api/messages${qs}`, { cache: "no-store" });
        if (!res.ok || reqId !== requestSeqRef.current) return;
        const data = await res.json();
        if (reqId !== requestSeqRef.current) return;
        setConversations(data.conversations || []);
        hasLoadedListRef.current = true;
        setActivePeer(selectedPeerId ? data.activePeer || null : null);
        setBlockStatus(
          data.blockStatus || { blockedByMe: false, blockedByPeer: false, reason: null }
        );
        setMessages(selectedPeerId ? data.messages || [] : []);
        if (shouldRefreshAuth || selectedPeerId) {
          refreshUserRef.current();
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoadingList(false);
        }
      }
    },
    [userId, selectedPeerId]
  );

  useEffect(() => {
    loadChat(false, false);
  }, [loadChat]);

  // Live refresh every 8 seconds while on Messages so incoming replies show up automatically
  useEffect(() => {
    if (!userId) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadChat(true, false);
      }
    }, 8_000);
    return () => window.clearInterval(timer);
  }, [userId, loadChat]);

  // Auto-scroll to newest message when opening or receiving messages
  useEffect(() => {
    if (selectedPeerId && messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [selectedPeerId, messages.length]);

  const openConversation = (peerId: string) => {
    setQuotaError(null);
    setSelectedPeerId(peerId);
    router.replace(`/messages?peerId=${encodeURIComponent(peerId)}`, { scroll: false });
  };

  const backToList = () => {
    setSelectedPeerId(null);
    setActivePeer(null);
    setMessages([]);
    setQuotaError(null);
    router.replace("/messages", { scroll: false });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activePeer) return;
    setSending(true);
    setQuotaError(null);
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiverId: activePeer.id, content: text.trim() }),
    });
    setSending(false);
    if (res.status === 402 || res.status === 403) {
      const data = await res.json().catch(() => ({}));
      setQuotaError(data.error || "Impossible d'envoyer ce message.");
      return;
    }
    if (res.ok) {
      setText("");
      await loadChat(true, true);
    }
  };

  const toggleReason = (reason: string) => {
    setSelectedReasons((prev) =>
      prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason]
    );
  };

  const handleConfirmBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer) return;
    if (selectedReasons.length === 0) {
      setBlockError("Veuillez cocher au moins une raison.");
      return;
    }
    setBlocking(true);
    setBlockError(null);
    try {
      const res = await fetch("/api/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blockedId: activePeer.id,
          reasons: selectedReasons,
          details: blockDetails.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBlockError(data.error || "Erreur lors du blocage.");
        return;
      }
      setShowBlockModal(false);
      setSelectedReasons([]);
      setBlockDetails("");
      setInfoToast(`${activePeer.fullName} a été bloqué(e). Il/elle ne peut plus vous écrire.`);
      await loadChat(true);
    } catch {
      setBlockError("Erreur réseau lors du blocage.");
    } finally {
      setBlocking(false);
    }
  };

  const handleUnblock = async () => {
    if (!activePeer) return;
    setBlocking(true);
    try {
      const res = await fetch(`/api/blocks?blockedId=${encodeURIComponent(activePeer.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setInfoToast(`${activePeer.fullName} a été débloqué(e).`);
        await loadChat(true);
      }
    } finally {
      setBlocking(false);
    }
  };

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 shadow-card max-w-lg mx-auto mt-10">
        <MessageSquare className="h-12 w-12 text-brand-600 mx-auto" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">Messagerie Ligéyalma</h1>
        <p className="mt-2 text-sm text-slate-600">
          Connectez-vous pour discuter en direct avec les artisans, travailleurs et recruteurs au
          Sénégal.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link
            href="/connexion"
            className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-5 py-2.5"
          >
            Se connecter
          </Link>
          <Link
            href="/inscription"
            className="rounded-xl border border-slate-200 font-bold text-sm px-5 py-2.5 text-slate-700"
          >
            Créer un compte
          </Link>
        </div>
      </div>
    );
  }

  const isConversationBlocked = blockStatus.blockedByMe || blockStatus.blockedByPeer;

  return (
    <div className="max-w-3xl mx-auto space-y-3">
      {infoToast && (
        <div className="rounded-xl bg-emerald-50 border border-brand-200 px-4 py-2.5 text-xs font-bold text-brand-900 flex items-center justify-between gap-2">
          <span>{infoToast}</span>
          <button type="button" onClick={() => setInfoToast(null)} className="text-brand-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* VUE 2 : BOÎTE DE MESSAGERIE OUVERTE (avec bouton Retour en haut à gauche) */}
      {selectedPeerId ? (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card overflow-hidden flex flex-col h-[calc(100vh-8.5rem)] min-h-[500px]">
          {/* En-tête de la discussion avec bouton Retour bien visible */}
          <div className="bg-white px-3 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={backToList}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 sm:px-3 py-2 text-xs font-extrabold text-slate-800 transition shrink-0"
              >
                <ArrowLeft className="h-4 w-4 text-brand-600" />
                <span>Retour</span>
              </button>

              {activePeer ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={activePeer.avatarUrl || ""}
                      alt={activePeer.fullName}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                    <span
                      title={activePeer.isConnected ? "En ligne maintenant" : "Hors ligne"}
                      className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                        activePeer.isConnected ? "bg-emerald-500" : "bg-amber-500"
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={`/utilisateurs/${activePeer.id}`}
                      prefetch={false}
                      className="text-sm font-extrabold text-slate-900 hover:text-brand-700 flex items-center gap-1 truncate"
                    >
                      <span className="truncate">{activePeer.fullName}</span>
                      {activePeer.isVerified && (
                        <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                      )}
                    </Link>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                      <span className="truncate">
                        {activePeer.talentProfile?.title ||
                          activePeer.recruiterProfile?.companyName ||
                          "Membre Ligéyalma"}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-0.5 shrink-0">
                        • <MapPin className="h-3 w-3" /> {activePeer.city}
                      </span>
                    </p>
                  </div>
                </div>
              ) : (
                <span className="text-xs font-semibold text-slate-500">Chargement...</span>
              )}
            </div>

            {activePeer && (
              <div className="flex items-center gap-1.5 shrink-0">
                {activePeer.phone && !isConversationBlocked && (
                  <a
                    href={`tel:${activePeer.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{activePeer.phone}</span>
                  </a>
                )}

                {blockStatus.blockedByMe ? (
                  <button
                    type="button"
                    disabled={blocking}
                    onClick={handleUnblock}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Débloquer</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setBlockError(null);
                      setSelectedReasons([]);
                      setBlockDetails("");
                      setShowBlockModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-rose-700 transition"
                    title="Bloquer cet utilisateur"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>Bloquer</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Fil des messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/70">
            {!activePeer ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Chargement de la discussion...
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-4">
                Démarrez la discussion avec <strong>{activePeer.fullName}</strong> ci-dessous.
              </div>
            ) : (
              <>
                {messages.map((m) => {
                  const isMe = m.senderId === user.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[82%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                          isMe
                            ? "bg-brand-600 text-white rounded-br-sm"
                            : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
                        }`}
                      >
                        <p className="leading-relaxed whitespace-pre-wrap break-words">
                          {m.content}
                        </p>
                        <p
                          className={`mt-1 text-[10px] ${
                            isMe ? "text-emerald-100" : "text-slate-400"
                          }`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString("fr-SN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={threadEndRef} />
              </>
            )}
          </div>

          {quota && !quota.isPaid && !isConversationBlocked && (
            <div className="bg-amber-50 border-t border-amber-200 px-4 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-900">
                Plan Gratuit : <strong>{quota.usage.messages}/{quota.limits.messages}</strong>{" "}
                messages utilisés
              </span>
              <Link
                href="/abonnement"
                className="font-extrabold text-brand-700 hover:underline shrink-0"
              >
                Passer en illimité (1 000 F) →
              </Link>
            </div>
          )}

          {quotaError && (
            <div className="bg-rose-50 border-t border-rose-200 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="font-bold text-rose-700">{quotaError}</span>
              {quotaError.toLowerCase().includes("plan gratuit") && (
                <Link
                  href="/abonnement"
                  className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold px-3 py-1.5 shrink-0"
                >
                  Payer maintenant
                </Link>
              )}
            </div>
          )}

          {isConversationBlocked ? (
            <div className="bg-rose-50 border-t border-rose-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-rose-800">
                <ShieldAlert className="h-4.5 w-4.5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    {blockStatus.blockedByMe
                      ? `Vous avez bloqué ${activePeer?.fullName}`
                      : "Discussion bloquée"}
                  </p>
                  <p className="text-rose-700 mt-0.5">
                    {blockStatus.blockedByMe
                      ? `Raison : ${blockStatus.reason || "Signalé"}. Cet utilisateur ne peut plus vous envoyer de message.`
                      : "Vous ne pouvez plus envoyer de message à cet utilisateur."}
                  </p>
                </div>
              </div>
              {blockStatus.blockedByMe && (
                <button
                  type="button"
                  disabled={blocking}
                  onClick={handleUnblock}
                  className="rounded-xl bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 font-bold text-xs px-3.5 py-2 shrink-0 transition"
                >
                  Débloquer
                </button>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSend}
              className="bg-white p-3.5 border-t border-slate-200 flex items-center gap-2.5"
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Écrire un message à ${activePeer?.fullName || "..."}...`}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:border-brand-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !text.trim() || !activePeer}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold text-sm px-4 py-2.5"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Envoyer</span>
              </button>
            </form>
          )}
        </div>
      ) : (
        /* VUE 1 : LISTE UNIQUEMENT DES PROFILS DES INTERLOCUTEURS */
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="bg-gradient-to-r from-[#0e7a34] to-[#16a34a] px-4 sm:px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                <span>Messages</span>
                {unreadMessages > 0 && (
                  <span className="rounded-full bg-red-600 text-white px-2.5 py-0.5 text-xs font-extrabold ring-2 ring-white/40">
                    {unreadMessages} non lu{unreadMessages > 1 ? "s" : ""}
                  </span>
                )}
              </h1>
              <p className="text-xs text-emerald-50 mt-0.5">
                Cliquez sur un interlocuteur pour ouvrir la discussion
              </p>
            </div>

            {notificationPermission === "default" && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await enableNotifications();
                  if (ok) {
                    setInfoToast(
                      "Notifications activées ! Vous serez alerté même quand l'application est fermée."
                    );
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-brand-800 hover:bg-emerald-50 font-extrabold text-xs px-3.5 py-2 shadow-sm transition shrink-0"
              >
                <Bell className="h-3.5 w-3.5 text-brand-600" />
                <span>Activer les alertes</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {loadingList ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <MessageSquare className="h-10 w-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">
                  Aucune discussion pour le moment.
                </p>
                <p className="text-xs text-slate-500">
                  Contactez un membre depuis la carte ou les offres &amp; besoins pour démarrer une
                  conversation !
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <Link
                    href="/carte-talents"
                    className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-4 py-2.5"
                  >
                    Ouvrir la Carte
                  </Link>
                  <Link
                    href="/offres"
                    className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs px-4 py-2.5"
                  >
                    Voir Offres &amp; Besoins
                  </Link>
                </div>
              </div>
            ) : (
              conversations.map((c) => {
                const hasUnread = c.unreadCount > 0;
                return (
                  <button
                    key={c.peer.id}
                    type="button"
                    onClick={() => openConversation(c.peer.id)}
                    className={`w-full text-left px-4 sm:px-5 py-3.5 flex items-center gap-3.5 transition ${
                      hasUnread
                        ? "bg-emerald-50/70 hover:bg-emerald-50"
                        : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={c.peer.avatarUrl || ""}
                        alt={c.peer.fullName}
                        className="h-12 w-12 rounded-full object-cover ring-2 ring-white shadow-xs"
                      />
                      <span
                        title={c.peer.isConnected ? "En ligne maintenant" : "Hors ligne"}
                        className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                          c.peer.isConnected ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-extrabold text-slate-900 truncate">
                          {c.peer.fullName}
                        </p>
                        <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                          {new Date(c.lastAt).toLocaleTimeString("fr-SN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-brand-700 truncate">
                        {c.peer.subtitle} • {c.peer.city}
                      </p>
                      <p
                        className={`text-xs truncate mt-0.5 ${
                          hasUnread ? "font-bold text-slate-900" : "text-slate-500"
                        }`}
                      >
                        {c.lastMessage}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hasUnread && (
                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-2 text-[11px] font-extrabold text-white shadow-xs">
                          {c.unreadCount > 99 ? "99+" : c.unreadCount}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Modal Bloquer l'utilisateur en cochant la raison */}
      {showBlockModal && activePeer && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowBlockModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <Ban className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Bloquer {activePeer.fullName}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cochez la ou les raisons du blocage :
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBlockModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {blockError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
                {blockError}
              </div>
            )}

            <form onSubmit={handleConfirmBlock} className="space-y-3.5">
              <div className="space-y-2">
                {BLOCK_REASONS.map((reason) => {
                  const checked = selectedReasons.includes(reason);
                  return (
                    <label
                      key={reason}
                      onClick={() => toggleReason(reason)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition select-none text-xs font-bold ${
                        checked
                          ? "bg-rose-50 border-rose-400 text-rose-900"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReason(reason)}
                        className="sr-only"
                      />
                      <span
                        className={`h-4.5 w-4.5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                          checked
                            ? "bg-rose-600 border-rose-600 text-white"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span>{reason}</span>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Précision <span className="font-normal text-slate-400">(facultatif)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={blockDetails}
                  onChange={(e) => setBlockDetails(e.target.value)}
                  placeholder="Expliquez brièvement si besoin..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowBlockModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={blocking || selectedReasons.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold text-xs px-4 py-2.5 shadow-sm transition"
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>{blocking ? "Blocage..." : "Confirmer le blocage"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-sm text-slate-500">Chargement de la messagerie...</div>}
    >
      <MessagesContent />
    </Suspense>
  );
}
