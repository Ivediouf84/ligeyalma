import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/admin", "/profil", "/messages", "/favoris", "/paiement"];

/**
 * Server-side route protection proxy (Next.js 16 convention, M-02).
 * Redirects unauthenticated visitors away from private/admin routes before rendering client bundles.
 * Sets Cache-Control: no-store + Vary: Cookie so redirects are NEVER cached by Next.js router prefetches.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    const token = req.cookies.get("ligeyalma_session")?.value;
    const looksLikeSignedToken = Boolean(token && token.includes(".") && token.length > 20);

    if (!looksLikeSignedToken) {
      const loginUrl = new URL("/connexion", req.url);
      loginUrl.searchParams.set("next", pathname);
      const res = NextResponse.redirect(loginUrl);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("Vary", "Cookie");
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/profil/:path*",
    "/messages/:path*",
    "/favoris/:path*",
    "/paiement/:path*",
  ],
};
