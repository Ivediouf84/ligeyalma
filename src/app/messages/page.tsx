"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Send, MessageSquare, MapPin, CheckCircle2, Phone } from "lucide-react";
import { useAuth } from "@/components/AuthContext";

interface Conversation {
  peer: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    city: string;
    neighborhood: string;
    isOnline: boolean;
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
  isVerified: boolean;
  talentProfile?: { title: string; hourlyRate: number } | null;
  recruiterProfile?: { companyName: string; sector: string } | null;
}

function MessagesContent() {
  const searchParams = useSearchParams();
  const initialPeerId = searchParams.get("peerId");
  const { user, quota, loginDemo, refreshUser } = useAuth();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activePeer, setActivePeer] = useState<ActivePeer | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(initialPeerId);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  const loadChat = useCallback(async () => {
    if (!user) return;
    const qs = selectedPeerId ? `?peerId=${encodeURIComponent(selectedPeerId)}` : "";
    const res = await fetch(`/api/messages${qs}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setConversations(data.conversations || []);
    setActivePeer(data.activePeer || null);
    setMessages(data.messages || []);
    if (!selectedPeerId && data.activePeer?.id) {
      setSelectedPeerId(data.activePeer.id);
    }
    refreshUser();
  }, [user, selectedPeerId, refreshUser]);

  useEffect(() => {
    loadChat();
  }, [loadChat]);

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
    if (res.status === 402) {
      const data = await res.json();
      setQuotaError(data.error || "Limite de 10 messages atteinte sur le Plan Gratuit.");
      return;
    }
    if (res.ok) {
      setText("");
      await loadChat();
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
          <button
            onClick={() => loginDemo()}
            className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm px-5 py-2.5"
          >
            Ouvrir avec le compte démo
          </button>
          <Link
            href="/connexion"
            className="rounded-xl border border-slate-200 font-bold text-sm px-5 py-2.5 text-slate-700"
          >
            Se connecter
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-7.5rem)] min-h-[540px]">
      {/* Conversations List */}
      <div className="md:col-span-4 border-r border-slate-200 flex flex-col">
        <div className="p-4 border-b border-slate-100">
          <h1 className="text-base font-extrabold text-slate-900">Messages</h1>
          <p className="text-xs text-slate-500">Discussions directes client ↔ prestataire</p>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Aucune conversation encore. Contactez un talent depuis la carte !
            </div>
          ) : (
            conversations.map((c) => {
              const active = c.peer.id === activePeer?.id;
              return (
                <button
                  key={c.peer.id}
                  onClick={() => setSelectedPeerId(c.peer.id)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition ${
                    active ? "bg-brand-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={c.peer.avatarUrl || ""}
                      alt={c.peer.fullName}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                    {c.peer.isOnline && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-brand-500 ring-2 ring-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">{c.peer.fullName}</p>
                      {c.unreadCount > 0 && (
                        <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-brand-700 truncate">
                      {c.peer.subtitle}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{c.lastMessage}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Chat Thread */}
      <div className="md:col-span-8 flex flex-col bg-slate-50/60">
        {activePeer ? (
          <>
            <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={activePeer.avatarUrl || ""}
                  alt={activePeer.fullName}
                  className="h-10 w-10 rounded-full object-cover"
                />
                <div>
                  <Link
                    href={`/utilisateurs/${activePeer.id}`}
                    className="text-sm font-extrabold text-slate-900 hover:text-brand-700 flex items-center gap-1"
                  >
                    {activePeer.fullName}
                    {activePeer.isVerified && <CheckCircle2 className="h-4 w-4 text-brand-600" />}
                  </Link>
                  <p className="text-xs text-slate-500 flex items-center gap-2">
                    <span>
                      {activePeer.talentProfile?.title ||
                        activePeer.recruiterProfile?.companyName ||
                        "Membre Ligéyalma"}
                    </span>
                    <span className="flex items-center gap-0.5">
                      <MapPin className="h-3 w-3" /> {activePeer.city}, {activePeer.neighborhood}
                    </span>
                  </p>
                </div>
              </div>

              {activePeer.phone && (
                <a
                  href={`tel:${activePeer.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{activePeer.phone}</span>
                </a>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  Démarrez la discussion avec {activePeer.fullName} ci-dessous.
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.senderId === user.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                          isMe
                            ? "bg-brand-600 text-white rounded-br-sm"
                            : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
                        }`}
                      >
                        <p className="leading-relaxed">{m.content}</p>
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
                })
              )}
            </div>

            {quota && !quota.isPaid && (
              <div className="bg-amber-50 border-t border-amber-200 px-4 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-900">
                  Plan Gratuit : <strong>{quota.usage.messages}/{quota.limits.messages}</strong> messages utilisés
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
                <Link
                  href="/abonnement"
                  className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold px-3 py-1.5 shrink-0"
                >
                  Payer maintenant
                </Link>
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="bg-white p-3.5 border-t border-slate-200 flex items-center gap-2.5"
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Écrire un message à ${activePeer.fullName}...`}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:border-brand-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold text-sm px-4 py-2.5"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Envoyer</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
            Sélectionnez une conversation
          </div>
        )}
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Chargement de la messagerie...</div>}>
      <MessagesContent />
    </Suspense>
  );
}
