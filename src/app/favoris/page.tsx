"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Heart, MapPin, Star, Send, Trash2, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/components/AuthContext";

interface FavItem {
  id: string;
  target: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    city: string;
    neighborhood: string;
    isOnline: boolean;
    isConnected?: boolean;
    isVerified: boolean;
    talentProfile?: { title: string; ratingAvg: number; ratingCount: number } | null;
    recruiterProfile?: { companyName: string; sector: string; ratingAvg: number; ratingCount: number } | null;
  };
}

export default function FavorisPage() {
  const { user, isAuthenticated, loading: authLoading, refreshUser } = useAuth();
  const [favorites, setFavorites] = useState<FavItem[]>([]);
  const [loading, setLoading] = useState(true);
  const userId = user?.id ?? null;

  const load = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    const res = await fetch("/api/favorites", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setFavorites(data.favorites || []);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const removeFav = async (targetId: string) => {
    // Optimistic removal for instant UI response
    const snapshot = favorites;
    setFavorites((prev) => prev.filter((f) => f.target.id !== targetId));
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId }),
      });
      if (!res.ok) {
        setFavorites(snapshot);
        return;
      }
      refreshUser();
    } catch {
      setFavorites(snapshot);
    }
  };

  if (authLoading || (isAuthenticated && !user)) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-2xl bg-white/80 animate-pulse" />
        <div className="h-40 rounded-2xl bg-white/80 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 shadow-card max-w-lg mx-auto mt-10">
        <Heart className="h-12 w-12 text-rose-500 mx-auto" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">Mes favoris</h1>
        <p className="mt-2 text-sm text-slate-600">
          Connectez-vous pour retrouver vos artisans, talents et recruteurs enregistrés.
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

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose-500 fill-rose-500" />
            Mes favoris ({favorites.length})
          </h1>
          <p className="text-xs text-slate-500">
            Retrouvez rapidement vos prestataires et recruteurs préférés au Sénégal
          </p>
        </div>
        <Link
          href="/carte-talents"
          className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2.5"
        >
          Explorer la carte →
        </Link>
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-white animate-pulse" />
      ) : favorites.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 text-sm text-slate-500">
          Aucun favori enregistré pour le moment. Cliquez sur le cœur sur la carte pour en ajouter !
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {favorites.map(({ target }) => (
            <div
              key={target.id}
              className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-card flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <img
                    src={target.avatarUrl || ""}
                    alt={target.fullName}
                    className="h-12 w-12 rounded-full object-cover ring-2 ring-emerald-100"
                  />
                  <span
                    title={target.isConnected ? "En ligne maintenant" : "Hors ligne"}
                    className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                      target.isConnected ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1">
                    {target.fullName}
                    {target.isVerified && <CheckCircle2 className="h-4 w-4 text-brand-600" />}
                  </h3>
                  <p className="text-xs font-semibold text-brand-700 truncate">
                    {target.talentProfile?.title || target.recruiterProfile?.companyName}
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-2 mt-1">
                    <span className="flex items-center gap-0.5">
                      <MapPin className="h-3 w-3" /> {target.city}, {target.neighborhood}
                    </span>
                    <span className="flex items-center gap-0.5 font-bold text-slate-800">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {(target.talentProfile?.ratingAvg || target.recruiterProfile?.ratingAvg || 4.8).toFixed(1)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  onClick={() => removeFav(target.id)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Retirer
                </button>
                <div className="flex gap-2">
                  <Link
                    href={`/utilisateurs/${target.id}`}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Voir profil
                  </Link>
                  <Link
                    href={`/messages?peerId=${target.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-brand-600 hover:bg-brand-700 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Send className="h-3 w-3" /> Contacter
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
