/**
 * Fenêtre de présence en ligne (point vert sur le profil, offres/besoins et listes).
 * 30 minutes : permet à un utilisateur sur téléphone de rester affiché « En ligne » (point vert)
 * tant que sa connexion téléphone est active (même s'il verrouille l'écran ou change d'app),
 * et passe au point orange uniquement après déconnexion ou inactivité prolongée hors connexion.
 */
export const ONLINE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes

export function isUserConnected(lastSeenAt?: Date | string | null): boolean {
  if (!lastSeenAt) return false;
  const ts = typeof lastSeenAt === "string" ? Date.parse(lastSeenAt) : lastSeenAt.getTime();
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= ONLINE_WINDOW_MS;
}
