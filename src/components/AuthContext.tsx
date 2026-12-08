"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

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

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  unreadMessages: number;
  pendingProposals: number;
  favoritesCount: number;
  quota: QuotaInfo | null;
  refreshUser: () => Promise<void>;
  loginDemo: (email?: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  unreadMessages: 0,
  pendingProposals: 0,
  favoritesCount: 0,
  quota: null,
  refreshUser: async () => {},
  loginDemo: async () => false,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingProposals, setPendingProposals] = useState(0);
  const [favoritesCount, setFavoritesCount] = useState(0);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        // Keep existing logged-in session intact on transient 5xx/network hiccups
        return;
      }
      const data = await res.json();
      setUser(data.user || null);
      setUnreadMessages(data.unreadMessages || 0);
      setPendingProposals(data.pendingProposals || 0);
      setFavoritesCount(data.favoritesCount || 0);
      setQuota(data.quota || null);
    } catch {
      // Do not clear an already-active user session on transient network failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Lightweight live presence heartbeat (green dot when connected, orange dot immediately when offline/closed)
  useEffect(() => {
    if (!user?.id) return;

    const sendOnlinePing = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetch("/api/auth/ping", { method: "POST", keepalive: true }).catch(() => {});
    };

    const sendOfflinePing = () => {
      try {
        if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
          navigator.sendBeacon("/api/auth/ping?offline=1");
        } else {
          fetch("/api/auth/ping?offline=1", { method: "POST", keepalive: true }).catch(() => {});
        }
      } catch {
        // ignore beacon errors
      }
    };

    sendOnlinePing();
    const interval = window.setInterval(sendOnlinePing, 55_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sendOnlinePing();
      } else {
        sendOfflinePing();
      }
    };
    const onOnline = () => sendOnlinePing();
    const onOffline = () => sendOfflinePing();

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("pagehide", sendOfflinePing);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("pagehide", sendOfflinePing);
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
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadMessages(0);
    setPendingProposals(0);
    setFavoritesCount(0);
    setQuota(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadMessages,
        pendingProposals,
        favoritesCount,
        quota,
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
