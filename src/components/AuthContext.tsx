"use client";

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  plan: string;
  city: string;
  neighborhood: string;
  lat: number;
  lng: number;
  isOnline: boolean;
  isVerified: boolean;
  isAdmin?: boolean;
  isSuspended?: boolean;
  talentProfile?: {
    id: string;
    title: string;
    category: string;
    skills: string;
    bio: string;
    achievements?: string;
    portfolioImage1?: string | null;
    portfolioImage2?: string | null;
    hourlyRate: number;
    experienceYears: number;
    radiusKm: number;
    availability: string;
    ratingAvg: number;
    ratingCount: number;
  } | null;
  recruiterProfile?: {
    id: string;
    companyName: string;
    companyType: string;
    sector: string;
    description: string;
    activeNeeds: number;
    ratingAvg: number;
    ratingCount: number;
  } | null;
}

export interface QuotaInfo {
  isPaid: boolean;
  limits: {
    messages: number;
    publications: number;
    proposals: number;
    favorites: number;
  };
  usage: {
    messages: number;
    publications: number;
    proposals: number;
    favorites: number;
  };
  remaining: {
    messages: number | null;
    publications: number | null;
    proposals: number | null;
    favorites: number | null;
  };
}

export type PushPermState = "default" | "granted" | "denied" | "unsupported";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  unreadMessages: number;
  pendingProposals: number;
  unreadLikes: number;
  unreadDomainListings: number;
  favoritesCount: number;
  quota: QuotaInfo | null;
  notificationPermission: PushPermState;
  enableNotifications: () => Promise<boolean>;
  refreshUser: () => Promise<void>;
  loginDemo: (email?: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAuthenticated: false,
  loading: true,
  unreadMessages: 0,
  pendingProposals: 0,
  unreadLikes: 0,
  unreadDomainListings: 0,
  favoritesCount: 0,
  quota: null,
  notificationPermission: "unsupported",
  enableNotifications: async () => false,
  refreshUser: async () => {},
  loginDemo: async () => false,
  logout: async () => {},
});

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function syncAppBadge(count: number) {
  if (typeof navigator === "undefined") return;
  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (contents?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (count > 0 && typeof nav.setAppBadge === "function") {
      await nav.setAppBadge(count);
    } else if (count === 0 && typeof nav.clearAppBadge === "function") {
      await nav.clearAppBadge();
    }
  } catch {
    // Ignore on browsers/OS without Badging API
  }
}

async function registerWebPushSubscription() {
  if (typeof window === "undefined") return;
  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (!vapidPublic) return;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublic),
      });
    }
    const json = sub.toJSON();
    if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        }),
      });
    }
  } catch {
    // Ignore push subscription failures silently (e.g. unsupported browser)
  }
}

const BASE_DOC_TITLE = "Ligéyalma — Connecter • Trouver • Réussir | Tous les métiers au Sénégal";
const AUTH_SNAPSHOT_KEY = "ligeyalma_user_snapshot_v1";

function readCachedUserSnapshot(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed && typeof parsed.id === "string" && typeof parsed.fullName === "string") {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedUserSnapshot(u: AuthUser | null) {
  if (typeof window === "undefined") return;
  try {
    if (!u) {
      window.localStorage.removeItem(AUTH_SNAPSHOT_KEY);
      return;
    }
    const slim: AuthUser = {
      ...u,
      // Avoid storing huge base64 avatars in localStorage if > 120KB
      avatarUrl: u.avatarUrl && u.avatarUrl.length <= 120_000 ? u.avatarUrl : null,
    };
    window.localStorage.setItem(AUTH_SNAPSHOT_KEY, JSON.stringify(slim));
  } catch {
    // ignore quota errors
  }
}

export function AuthProvider({
  children,
  initialAuthenticated = false,
}: {
  children: React.ReactNode;
  initialAuthenticated?: boolean;
}) {
  const [hasServerSession, setHasServerSession] = useState(initialAuthenticated);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(initialAuthenticated);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingProposals, setPendingProposals] = useState(0);
  const [unreadLikes, setUnreadLikes] = useState(0);
  const [unreadDomainListings, setUnreadDomainListings] = useState(0);
  const [favoritesCount, setFavoritesCount] = useState(0);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<PushPermState>("unsupported");

  const lastNotifiedMsgIdRef = useRef<string | null>(null);
  const lastNotifiedDomainIdRef = useRef<string | null>(null);
  const initialUnreadPollDoneRef = useRef(false);
  const lastUnreadPollAtRef = useRef(0);
  const lastPingAtRef = useRef(0);

  // Immediately hydrate cached user profile at t=0ms ONLY when server confirmed a valid session cookie
  useEffect(() => {
    if (initialAuthenticated) {
      const snap = readCachedUserSnapshot();
      if (snap) setUser(snap);
    } else {
      writeCachedUserSnapshot(null);
    }
  }, [initialAuthenticated]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        return;
      }
      const data = await res.json();
      const nextUser: AuthUser | null = data.user || null;
      setUser(nextUser);
      setHasServerSession(Boolean(nextUser));
      writeCachedUserSnapshot(nextUser);
      setUnreadMessages(data.unreadMessages || 0);
      setPendingProposals(data.pendingProposals || 0);
      setUnreadLikes(data.unreadLikes || 0);
      setUnreadDomainListings(data.unreadDomainListings || 0);
      setFavoritesCount(data.favoritesCount || 0);
      setQuota(data.quota || null);
      if (nextUser) {
        // /api/auth/me already ran getCurrentUser() (updates lastSeenAt) & loaded unread counts
        lastPingAtRef.current = Date.now();
        lastUnreadPollAtRef.current = Date.now();
        if (!(data.unreadMessages || 0) && !(data.unreadDomainListings || 0)) {
          initialUnreadPollDoneRef.current = true;
        }
      }
    } catch {
      // Do not clear an already-active user session on transient network failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Detect browser Notification permission
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission as PushPermState);
    } else {
      setNotificationPermission("unsupported");
    }
  }, []);

  // Keep App Icon Badge + Browser Tab Title in sync with all unread alerts
  useEffect(() => {
    if (typeof window === "undefined") return;
    const totalAlerts = user
      ? unreadMessages + pendingProposals + unreadLikes + unreadDomainListings
      : 0;
    syncAppBadge(totalAlerts);
    if (user && totalAlerts > 0) {
      document.title = `(${totalAlerts}) Nouvelle alerte — Ligéyalma`;
    } else {
      document.title = BASE_DOC_TITLE;
    }
  }, [user, unreadMessages, pendingProposals, unreadLikes, unreadDomainListings]);

  // Auto-register Web Push subscription whenever user is logged in and permission is already granted
  useEffect(() => {
    if (user?.id && notificationPermission === "granted") {
      registerWebPushSubscription();
    }
  }, [user?.id, notificationPermission]);

  const enableNotifications = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm as PushPermState);
      if (perm === "granted") {
        await registerWebPushSubscription();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  // Live unread polling every 45s ONLY while tab is visible (background/closed gets Web Push!)
  useEffect(() => {
    if (!user?.id) {
      initialUnreadPollDoneRef.current = false;
      lastNotifiedMsgIdRef.current = null;
      lastNotifiedDomainIdRef.current = null;
      return;
    }

    const pollUnread = async (force = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastUnreadPollAtRef.current < 3_000) return;
      lastUnreadPollAtRef.current = now;
      try {
        const res = await fetch("/api/notifications/unread", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          unreadMessages?: number;
          pendingProposals?: number;
          unreadLikes?: number;
          unreadDomainListings?: number;
          latestUnread?: {
            id: string;
            senderId: string;
            senderName: string;
            preview: string;
          } | null;
          latestDomainAlert?: {
            id: string;
            requestId: string;
            kind: string;
            title: string;
            category: string;
            city: string;
            authorName: string;
          } | null;
        };
        const count = Number(data.unreadMessages) || 0;
        setUnreadMessages(count);
        if (typeof data.pendingProposals === "number") {
          setPendingProposals(data.pendingProposals);
        }
        if (typeof data.unreadLikes === "number") {
          setUnreadLikes(data.unreadLikes);
        }
        if (typeof data.unreadDomainListings === "number") {
          setUnreadDomainListings(data.unreadDomainListings);
        }

        const latest = data.latestUnread;
        if (latest && latest.id) {
          const isBrandNew =
            initialUnreadPollDoneRef.current &&
            lastNotifiedMsgIdRef.current !== latest.id;
          lastNotifiedMsgIdRef.current = latest.id;

          // If a brand-new message arrived and user granted notification permission, show a crisp alert via SW
          if (
            isBrandNew &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted" &&
            !window.location.pathname.startsWith("/messages")
          ) {
            try {
              const reg = await navigator.serviceWorker?.getRegistration();
              if (reg) {
                await reg.showNotification(`Nouveau message de ${latest.senderName}`, {
                  body: latest.preview,
                  icon: "/icons/icon-192.png?v=3",
                  badge: "/icons/icon-192.png?v=3",
                  tag: `ligeyalma-msg-${latest.senderId}`,
                  data: { url: `/messages?peerId=${encodeURIComponent(latest.senderId)}` },
                });
              }
            } catch {
              // ignore if SW notification unavailable
            }
          }
        }

        const latestDomain = data.latestDomainAlert;
        if (latestDomain && latestDomain.id) {
          const isBrandNewDomain =
            initialUnreadPollDoneRef.current &&
            lastNotifiedDomainIdRef.current !== latestDomain.id;
          lastNotifiedDomainIdRef.current = latestDomain.id;

          if (
            isBrandNewDomain &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted" &&
            !window.location.pathname.startsWith("/offres")
          ) {
            try {
              const reg = await navigator.serviceWorker?.getRegistration();
              if (reg) {
                const isOffer = latestDomain.kind === "OFFRE";
                await reg.showNotification(
                  isOffer
                    ? `Nouvelle offre • ${latestDomain.category}`
                    : `Nouveau besoin • ${latestDomain.category}`,
                  {
                    body: `${latestDomain.title} (${latestDomain.city}) — par ${latestDomain.authorName}`,
                    icon: "/icons/icon-192.png?v=3",
                    badge: "/icons/icon-192.png?v=3",
                    tag: `ligeyalma-listing-${latestDomain.requestId}`,
                    data: { url: `/offres?selected=${encodeURIComponent(latestDomain.requestId)}` },
                  }
                );
              }
            } catch {
              // ignore if SW notification unavailable
            }
          }
        }
        initialUnreadPollDoneRef.current = true;
      } catch {
        // ignore transient network errors
      }
    };

    const timer = window.setInterval(() => pollUnread(false), 45_000);
    const onWake = () => {
      if (document.visibilityState === "visible") {
        pollUnread(false);
      }
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [user?.id]);

  // Live presence heartbeat every 5 min (well inside 30 min window), deduplicated against auth/me
  useEffect(() => {
    if (!user?.id) return;

    const sendOnlinePing = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastPingAtRef.current < 60_000) return;
      lastPingAtRef.current = now;
      fetch("/api/auth/ping", { method: "POST", keepalive: true }).catch(() => {});
    };

    const interval = window.setInterval(sendOnlinePing, 300_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sendOnlinePing();
      }
    };
    const onOnline = () => sendOnlinePing();
    const onFocus = () => sendOnlinePing();

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);
    window.addEventListener("focus", onFocus);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onFocus);
    };
  }, [user?.id]);

  const loginDemo = useCallback(
    async (email = "ibou.diouf@ligeyalma.sn") => {
      if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
        return false;
      }
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: process.env.NEXT_PUBLIC_DEMO_PASSWORD || "" }),
      });
      if (res.ok) {
        await refreshUser();
        return true;
      }
      return false;
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
      }
    } catch {
      // ignore
    }
    await fetch("/api/auth/logout", { method: "POST" });
    syncAppBadge(0);
    writeCachedUserSnapshot(null);
    setHasServerSession(false);
    setUser(null);
    setUnreadMessages(0);
    setPendingProposals(0);
    setUnreadLikes(0);
    setUnreadDomainListings(0);
    setFavoritesCount(0);
    setQuota(null);
  }, []);

  const isAuthenticated = Boolean(user) || hasServerSession;

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        loading,
        unreadMessages,
        pendingProposals,
        unreadLikes,
        unreadDomainListings,
        favoritesCount,
        quota,
        notificationPermission,
        enableNotifications,
        refreshUser,
        loginDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
