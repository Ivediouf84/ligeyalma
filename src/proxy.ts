import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/carte-talents",
  "/carte-recruteurs",
  "/offres",
  "/talent-du-jour",
  "/matching",
  "/utilisateurs",
  "/abonnement",
  "/admin",
  "/profil",
  "/messages",
  "/favoris",
  "/paiement",
];

/**
 * Server-side route protection proxy (Next.js 16 convention).
 * Any visitor without an active account/session can ONLY view the Dashboard home (/),
 * /inscription, /connexion, /mot-de-passe-oublie, and /legal.
 * All other routes redirect directly to /inscription with no-store headers.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    const token = req.cookies.get("ligeyalma_session")?.value;
    const looksLikeSignedToken = Boolean(token && token.includes(".") && token.length > 20);

    if (!looksLikeSignedToken) {
      const registerUrl = new URL("/inscription", req.url);
      const res = NextResponse.redirect(registerUrl);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("Vary", "Cookie");
      return res;
    }

    // Prevent CDN/browser from caching protected pages across auth states
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("Vary", "Cookie");
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/carte-talents/:path*",
    "/carte-recruteurs/:path*",
    "/offres/:path*",
    "/talent-du-jour/:path*",
    "/matching/:path*",
    "/utilisateurs/:path*",
    "/abonnement/:path*",
    "/admin/:path*",
    "/profil/:path*",
    "/messages/:path*",
    "/favoris/:path*",
    "/paiement/:path*",
  ],
};
