/**
 * Durée maximale sans heartbeat avant qu'un utilisateur soit considéré hors-ligne (point orange).
 * Le client envoie un ping ultra-léger toutes les 55 secondes tant que l'onglet est actif,
 * et un sendBeacon offline immédiat à la fermeture de l'onglet ou à la déconnexion.
 */
export const ONLINE_WINDOW_MS = 120_000; // 2 minutes

export function isUserConnected(lastSeenAt?: Date | string | null): boolean {
  if (!lastSeenAt) return false;
  const ts = typeof lastSeenAt === "string" ? Date.parse(lastSeenAt) : lastSeenAt.getTime();
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= ONLINE_WINDOW_MS;
}
