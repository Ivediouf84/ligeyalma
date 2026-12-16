"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Clock,
  Search,
  AlertCircle,
  Star,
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
  status?: "sending" | "sent" | "failed";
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
    isAuthenticated,
    loading: authLoading,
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
  const [loadingThread, setLoadingThread] = useState(false);
  const [listFilter, setListFilter] = useState("");
  const [text, setText] = useState("");
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [infoToast, setInfoToast] = useState<string | null>(null);

  // Block modal state
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [blockDetails, setBlockDetails] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);

  // Verified chat review modal state (Logic #3)
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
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
      if (!silent) {
        if (!hasLoadedListRef.current && !selectedPeerId) {
          setLoadingList(true);
        }
        if (selectedPeerId) {
          setLoadingThread(true);
        }
      }
      try {
        // Use ultra-light threadOnly endpoint during background polling inside an open chat
        const isFastThreadPoll = silent && Boolean(selectedPeerId);
        const qs = selectedPeerId
          ? `?peerId=${encodeURIComponent(selectedPeerId)}${isFastThreadPoll ? "&threadOnly=1" : ""}`
          : "";
        const res = await fetch(`/api/messages${qs}`, { cache: "no-store" });
        if (!res.ok || reqId !== requestSeqRef.current) return;
        const data = await res.json();
        if (reqId !== requestSeqRef.current) return;

        if (!isFastThreadPoll && Array.isArray(data.conversations)) {
          setConversations(data.conversations);
          hasLoadedListRef.current = true;
        }
        if (!isFastThreadPoll) {
          setActivePeer(selectedPeerId ? data.activePeer || null : null);
        }
        if (data.blockStatus) {
          setBlockStatus(data.blockStatus);
        }
        if (selectedPeerId && Array.isArray(data.messages)) {
          // Preserve any in-flight optimistic ("sending") messages while merging server messages
          setMessages((prev) => {
            const pendingOptimistic = prev.filter((m) => m.status === "sending");
            const serverMsgs: ChatMessage[] = data.messages.map((m: ChatMessage) => ({
              ...m,
              status: "sent" as const,
            }));
            if (pendingOptimistic.length === 0) return serverMsgs;
            return [...serverMsgs, ...pendingOptimistic];
          });
        } else if (!selectedPeerId) {
          setMessages([]);
        }
        if (shouldRefreshAuth || (!silent && selectedPeerId)) {
          refreshUserRef.current();
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoadingList(false);
          setLoadingThread(false);
        }
      }
    },
    [userId, selectedPeerId]
  );

  useEffect(() => {
    loadChat(false, false);
  }, [loadChat]);

  // Live polling: 7s lightweight threadOnly poll inside a chat, 15s on interlocutors list (only when visible)
  useEffect(() => {
    if (!userId) return;
    const intervalMs = selectedPeerId ? 7_000 : 15_000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadChat(true, false);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [userId, selectedPeerId, loadChat]);

  // Smooth auto-scroll to newest message
  useEffect(() => {
    if (selectedPeerId && messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [selectedPeerId, messages.length]);

  const openConversation = (conv: Conversation) => {
    setQuotaError(null);
    // Instant 0ms header hydration from already-loaded list!
    setActivePeer({
      id: conv.peer.id,
      fullName: conv.peer.fullName,
      avatarUrl: conv.peer.avatarUrl,
      phone: null,
      city: conv.peer.city,
      neighborhood: conv.peer.neighborhood,
      isOnline: conv.peer.isOnline,
      isConnected: conv.peer.isConnected,
      isVerified: false,
      talentProfile: { title: conv.peer.subtitle, hourlyRate: 0 },
      recruiterProfile: null,
    });
    // Optimistically clear unread badge for this peer
    if (conv.unreadCount > 0) {
      setConversations((prev) =>
        prev.map((c) => (c.peer.id === conv.peer.id ? { ...c, unreadCount: 0 } : c))
      );
    }
    setMessages([]);
    setSelectedPeerId(conv.peer.id);
    router.replace(`/messages?peerId=${encodeURIComponent(conv.peer.id)}`, { scroll: false });
  };

  const backToList = () => {
    setSelectedPeerId(null);
    setActivePeer(null);
    setMessages([]);
    setQuotaError(null);
    router.replace("/messages", { scroll: false });
  };

  // ULTRA-FAST OPTIMISTIC SEND (0ms UI display like WhatsApp — zero full reload after send!)
  const sendMessageContent = async (rawContent: string, retryTempId?: string) => {
    const content = rawContent.trim();
    if (!content || !activePeer || !userId) return;

    const peerId = activePeer.id;
    const tempId = retryTempId || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    setQuotaError(null);
    if (!retryTempId) {
      setText("");
      // Focus back on input immediately for rapid consecutive messages
      inputRef.current?.focus();
    }

    const optimisticMsg: ChatMessage = {
      id: tempId,
      senderId: userId,
      receiverId: peerId,
      content,
      createdAt: nowIso,
      status: "sending",
    };

    // 1. Display bubble INSTANTLY at 0ms
    setMessages((prev) =>
      retryTempId
        ? prev.map((m) => (m.id === retryTempId ? optimisticMsg : m))
        : [...prev, optimisticMsg]
    );

    // 2. Update conversation preview instantly too
    setConversations((prev) => {
      const exists = prev.some((c) => c.peer.id === peerId);
      if (exists) {
        const updated = prev.map((c) =>
          c.peer.id === peerId ? { ...c, lastMessage: content, lastAt: nowIso } : c
        );
        return updated.sort(
          (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime()
        );
      }
      return [
        {
          peer: {
            id: activePeer.id,
            fullName: activePeer.fullName,
            avatarUrl: activePeer.avatarUrl,
            city: activePeer.city,
            neighborhood: activePeer.neighborhood,
            isOnline: activePeer.isOnline,
            isConnected: activePeer.isConnected,
            subtitle:
              activePeer.talentProfile?.title ||
              activePeer.recruiterProfile?.companyName ||
              activePeer.city,
          },
          lastMessage: content,
          lastAt: nowIso,
          unreadCount: 0,
        },
        ...prev,
      ];
    });

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiverId: peerId, content }),
      });

      if (res.ok) {
        const data = await res.json();
        const saved: ChatMessage = { ...data.message, status: "sent" };
        // Swap temp message cleanly with confirmed DB message (ZERO full reload!)
        setMessages((prev) => prev.map((m) => (m.id === tempId ? saved : m)));
        // Only update free-plan quota silently in background if user is on FREE plan
        if (quota && !quota.isPaid) {
          refreshUserRef.current();
        }
        return;
      }

      const errData = await res.json().catch(() => ({}));
      if (res.status === 402 || res.status === 403) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setText(content);
        setQuotaError(errData.error || "Impossible d'envoyer ce message.");
        return;
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: "failed" } : m))
      );
      setQuotaError(errData.error || "Échec d'envoi. Touchez « Réessayer » sur le message.");
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: "failed" } : m))
      );
      setQuotaError("Connexion instable. Touchez « Réessayer » pour renvoyer le message.");
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activePeer) return;
    await sendMessageContent(text);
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
      setBlockStatus({
        blockedByMe: true,
        blockedByPeer: blockStatus.blockedByPeer,
        reason: selectedReasons.join(", "),
      });
      setInfoToast(`${activePeer.fullName} a été bloqué(e). Il/elle ne peut plus vous écrire.`);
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
        setBlockStatus({
          blockedByMe: false,
          blockedByPeer: blockStatus.blockedByPeer,
          reason: null,
        });
        setInfoToast(`${activePeer.fullName} a été débloqué(e).`);
        loadChat(true, false);
      }
    } finally {
      setBlocking(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer) return;
    setSubmittingReview(true);
    setReviewError(null);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(activePeer.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReviewError(data.error || "Impossible d'enregistrer votre avis.");
        return;
      }
      setShowReviewModal(false);
      setReviewComment("");
      setReviewRating(5);
      setInfoToast(
        `Merci ! Votre avis vérifié (${reviewRating}/5 ★) pour ${activePeer.fullName} a été publié.`
      );
    } catch {
      setReviewError("Erreur réseau lors de l'envoi de l'avis.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const filteredConversations = useMemo(() => {
    const q = listFilter.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.peer.fullName.toLowerCase().includes(q) ||
        c.peer.subtitle.toLowerCase().includes(q) ||
        c.peer.city.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
    );
  }, [conversations, listFilter]);

  if (authLoading || (isAuthenticated && !user)) {
    return (
      <div className="max-w-3xl mx-auto space-y-3">
        <div className="h-20 rounded-3xl bg-white/80 animate-pulse" />
        <div className="h-20 rounded-3xl bg-white/80 animate-pulse" />
        <div className="h-20 rounded-3xl bg-white/80 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center border border-emerald-900/10 shadow-card max-w-lg mx-auto mt-10 animate-fade-in-up">
        <div className="h-14 w-14 rounded-2xl bg-emerald-50 border border-brand-200 text-brand-600 flex items-center justify-center mx-auto">
          <MessageSquare className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">Messagerie Ligéyalma</h1>
        <p className="mt-2 text-sm text-slate-600">
          Connectez-vous pour discuter instantanément avec les artisans, travailleurs et recruteurs
          au Sénégal.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/connexion"
            className="btn-modern rounded-xl bg-gradient-to-r from-brand-600 to-emerald-600 hover:from-brand-700 hover:to-emerald-700 text-white font-bold text-sm px-5 py-2.5 shadow-glow"
          >
            Se connecter
          </Link>
          <Link
            href="/inscription"
            className="btn-modern rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 font-bold text-sm px-5 py-2.5 text-slate-700"
          >
            Créer un compte
          </Link>
        </div>
      </div>
    );
  }

  const isConversationBlocked = blockStatus.blockedByMe || blockStatus.blockedByPeer;

  return (
    <div className="max-w-3xl mx-auto space-y-3 animate-fade-in-up">
      {infoToast && (
        <div className="rounded-2xl bg-emerald-50 border border-brand-200 px-4 py-3 text-xs font-bold text-brand-900 flex items-center justify-between gap-2 shadow-xs">
          <span>{infoToast}</span>
          <button
            type="button"
            onClick={() => setInfoToast(null)}
            className="p-1 rounded-lg hover:bg-emerald-100 text-brand-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* VUE 2 : BOÎTE DE MESSAGERIE OUVERTE (avec bouton Retour en haut à gauche) */}
      {selectedPeerId ? (
        <div className="rounded-3xl bg-white border border-emerald-900/10 shadow-card overflow-hidden flex flex-col h-[calc(100vh-11.5rem)] lg:h-[calc(100vh-8rem)] min-h-[460px]">
          {/* En-tête moderne avec bouton Retour bien visible */}
          <div className="bg-white/95 backdrop-blur-md px-3 sm:px-5 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={backToList}
                className="btn-modern inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 hover:bg-emerald-50 hover:border-brand-300 px-3 py-2 text-xs font-extrabold text-slate-800 shrink-0"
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
                      className="h-10 w-10 rounded-full object-cover ring-2 ring-emerald-100"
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
                      <span
                        className={`font-bold ${
                          activePeer.isConnected ? "text-emerald-600" : "text-amber-600"
                        }`}
                      >
                        {activePeer.isConnected ? "En ligne" : "Hors ligne"}
                      </span>
                      <span>•</span>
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
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-full bg-slate-100 animate-pulse" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-28 rounded bg-slate-100 animate-pulse" />
                    <div className="h-2.5 w-20 rounded bg-slate-100 animate-pulse" />
                  </div>
                </div>
              )}
            </div>

            {activePeer && (
              <div className="flex items-center gap-1.5 shrink-0">
                {activePeer.phone && !isConversationBlocked && (
                  <a
                    href={`tel:${activePeer.phone}`}
                    className="btn-modern inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-brand-800 hover:bg-emerald-100"
                    title={`Appeler ${activePeer.phone}`}
                  >
                    <Phone className="h-3.5 w-3.5 text-brand-600" />
                    <span className="hidden sm:inline">{activePeer.phone}</span>
                  </a>
                )}

                {!isConversationBlocked && messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setReviewError(null);
                      setShowReviewModal(true);
                    }}
                    className="btn-modern btn-gold inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold"
                    title={`Noter ${activePeer.fullName}`}
                  >
                    <Star className="h-3.5 w-3.5 fill-slate-900 text-slate-900" />
                    <span>Noter</span>
                  </button>
                )}

                {blockStatus.blockedByMe ? (
                  <button
                    type="button"
                    disabled={blocking}
                    onClick={handleUnblock}
                    className="btn-modern inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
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
                    className="btn-modern inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700"
                    title="Bloquer cet utilisateur"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>Bloquer</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Fil des messages ultra-fluide */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-2.5 bg-gradient-to-b from-[#f1faf4] to-[#f8fafc]">
            {loadingThread && messages.length === 0 ? (
              <div className="space-y-3 py-6">
                <div className="h-10 w-2/3 rounded-2xl bg-white/80 animate-pulse" />
                <div className="h-10 w-1/2 ml-auto rounded-2xl bg-emerald-100/80 animate-pulse" />
                <div className="h-10 w-3/5 rounded-2xl bg-white/80 animate-pulse" />
              </div>
            ) : !activePeer ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Utilisateur introuvable ou indisponible.
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-2">
                <div className="h-12 w-12 rounded-2xl bg-white border border-emerald-200/80 text-brand-600 flex items-center justify-center shadow-xs">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-600">
                  Envoyez votre premier message à{" "}
                  <strong className="text-slate-900">{activePeer.fullName}</strong> ci-dessous.
                </p>
              </div>
            ) : (
              <>
                {messages.map((m) => {
                  const isMe = m.senderId === user.id;
                  const isFailed = m.status === "failed";
                  const isSending = m.status === "sending";
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[84%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-xs transition ${
                          isMe
                            ? isFailed
                              ? "bg-rose-600 text-white rounded-br-sm"
                              : "bg-gradient-to-br from-[#159441] to-[#16a34a] text-white rounded-br-sm"
                            : "bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm"
                        } ${isSending ? "opacity-90" : ""}`}
                      >
                        <p className="leading-relaxed whitespace-pre-wrap break-words">
                          {m.content}
                        </p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                            isMe ? "text-emerald-100" : "text-slate-400"
                          }`}
                        >
                          <span>
                            {new Date(m.createdAt).toLocaleTimeString("fr-SN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isMe && (
                            <>
                              {isSending && <Clock className="h-3 w-3 opacity-85" />}
                              {!isSending && !isFailed && <Check className="h-3 w-3" />}
                              {isFailed && (
                                <button
                                  type="button"
                                  onClick={() => sendMessageContent(m.content, m.id)}
                                  className="inline-flex items-center gap-0.5 rounded bg-white/20 px-1.5 py-0.5 font-bold text-white hover:bg-white/30 ml-1"
                                >
                                  <AlertCircle className="h-3 w-3" /> Réessayer
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={threadEndRef} />
              </>
            )}
          </div>

          {quota && !quota.isPaid && !isConversationBlocked && (
            <div className="bg-amber-50 border-t border-amber-200/80 px-4 py-2 flex items-center justify-between gap-2 text-xs">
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
                  className="btn-modern rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold px-3 py-1.5 shrink-0"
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
                  className="btn-modern rounded-xl bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 font-bold text-xs px-3.5 py-2 shrink-0"
                >
                  Débloquer
                </button>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSend}
              className="bg-white px-3 sm:px-4 py-3 border-t border-slate-200/80 flex items-center gap-2"
            >
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Écrire un message à ${activePeer?.fullName || "..."}...`}
                autoComplete="off"
                className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none transition"
              />
              <button
                type="submit"
                disabled={!text.trim() || !activePeer}
                className="btn-modern btn-primary inline-flex items-center justify-center gap-1.5 rounded-2xl disabled:opacity-45 font-extrabold text-sm px-4 py-2.5 shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Envoyer</span>
              </button>
            </form>
          )}
        </div>
      ) : (
        /* VUE 1 : LISTE UNIQUEMENT DES PROFILS DES INTERLOCUTEURS */
        <div className="rounded-3xl bg-white border border-emerald-900/10 shadow-card overflow-hidden">
          <div className="bg-gradient-to-r from-[#095d28] via-[#128a3d] to-[#16a34a] px-4 sm:px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3">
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
              <p className="text-xs text-emerald-50/95 mt-0.5">
                Touchez un interlocuteur pour ouvrir instantanément la discussion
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
                className="btn-modern inline-flex items-center gap-1.5 rounded-xl bg-white text-brand-800 hover:bg-emerald-50 font-extrabold text-xs px-3.5 py-2 shadow-sm shrink-0"
              >
                <Bell className="h-3.5 w-3.5 text-brand-600" />
                <span>Activer les alertes</span>
              </button>
            )}
          </div>

          {conversations.length >= 4 && (
            <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-100">
              <div className="relative flex items-center">
                <Search className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  value={listFilter}
                  onChange={(e) => setListFilter(e.target.value)}
                  placeholder="Filtrer un interlocuteur (nom, métier, ville)..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {loadingList ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-slate-700">
                  {conversations.length === 0
                    ? "Aucune discussion pour le moment."
                    : "Aucun interlocuteur ne correspond à cette recherche."}
                </p>
                {conversations.length === 0 && (
                  <>
                    <p className="text-xs text-slate-500">
                      Contactez un membre depuis la carte ou les offres &amp; besoins pour démarrer
                      une conversation !
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <Link
                        href="/carte-talents"
                        className="btn-modern rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-4 py-2.5 shadow-sm"
                      >
                        Ouvrir la Carte
                      </Link>
                      <Link
                        href="/offres"
                        className="btn-modern rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs px-4 py-2.5"
                      >
                        Voir Offres &amp; Besoins
                      </Link>
                    </div>
                  </>
                )}
              </div>
            ) : (
              filteredConversations.map((c) => {
                const hasUnread = c.unreadCount > 0;
                return (
                  <button
                    key={c.peer.id}
                    type="button"
                    onClick={() => openConversation(c)}
                    className={`w-full text-left px-4 sm:px-5 py-3.5 flex items-center gap-3.5 transition-colors active:bg-emerald-100/60 ${
                      hasUnread
                        ? "bg-emerald-50/75 hover:bg-emerald-50"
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

      {/* Modal Noter un interlocuteur après échange (Avis vérifié) */}
      {showReviewModal && activePeer && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowReviewModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-4 animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Noter {activePeer.fullName}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Avis vérifié suite à votre échange sur Ligéyalma
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reviewError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
                {reviewError}
              </div>
            )}

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="flex flex-col items-center gap-1.5 py-2 rounded-2xl bg-amber-50/60 border border-amber-200/70">
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      className="p-1 transition-transform hover:scale-110 active:scale-95"
                      aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
                    >
                      <Star
                        className={`h-8 w-8 ${
                          n <= reviewRating
                            ? "fill-amber-400 text-amber-500"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <p className="text-xs font-extrabold text-amber-900">
                  {reviewRating === 5
                    ? "Excellent (5/5)"
                    : reviewRating === 4
                    ? "Très bien (4/5)"
                    : reviewRating === 3
                    ? "Correct (3/5)"
                    : reviewRating === 2
                    ? "Passable (2/5)"
                    : "Décevant (1/5)"}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Votre commentaire *
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={500}
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Ponctualité, qualité du travail, sérieux..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="btn-modern rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submittingReview || reviewComment.trim().length < 5}
                  className="btn-modern inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#128a3d] to-[#16a34a] hover:from-[#0f7432] hover:to-[#15803d] disabled:opacity-50 text-white font-extrabold text-xs px-4 py-2.5 shadow-sm"
                >
                  <Star className="h-3.5 w-3.5 fill-white" />
                  <span>{submittingReview ? "Envoi..." : "Publier mon avis"}</span>
                </button>
              </div>
            </form>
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
            className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-4 animate-fade-in-up"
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
                  className="btn-modern rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={blocking || selectedReasons.length === 0}
                  className="btn-modern inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold text-xs px-4 py-2.5 shadow-sm"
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
