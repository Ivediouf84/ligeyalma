import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/admin", "/profil", "/messages", "/favoris", "/paiement"];

/**
 * Server-side route protection proxy (Next.js 16 convention, M-02).
 * Redirects unauthenticated visitors away from private/admin routes before rendering client bundles.
 * Full cryptographic HMAC verification & admin phone checks are additionally enforced on every API route.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    const token = req.cookies.get("ligeyalma_session")?.value;
    const looksLikeSignedToken = Boolean(token && token.includes(".") && token.length > 20);

    if (!looksLikeSignedToken) {
      const loginUrl = new URL("/connexion", req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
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
