import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { safeEqualStrings } from "./security";

const SESSION_COOKIE = "ligeyalma_session";
// Persistent 1-year session (renewed automatically via sliding window until user clicks "Se déconnecter")
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 365;
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
const SLIDING_RENEW_INTERVAL_MS = 1000 * 60 * 60 * 24; // Refresh cookie once per day on active use

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "FATAL SECURITY CONFIG: SESSION_SECRET manquant ou inférieur à 32 caractères en production."
      );
    }
    return "local-dev-only-ephemeral-session-key-do-not-use-in-prod";
  }
  return secret;
}

export function signToken(userId: string): string {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: now, exp: now + SESSION_TTL_MS })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function decodeVerifiedToken(token: string): { uid: string; iat: number; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  let expected: string;
  try {
    expected = crypto
      .createHmac("sha256", getSessionSecret())
      .update(payload)
      .digest("base64url");
  } catch {
    return null;
  }

  if (!safeEqualStrings(sig, expected)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: string; iat?: number; exp?: number };

    if (!decoded.uid || typeof decoded.uid !== "string") return null;

    const now = Date.now();
    const iat = typeof decoded.iat === "number" ? decoded.iat : now;
    const exp = typeof decoded.exp === "number" ? decoded.exp : iat + SESSION_TTL_MS;

    if (now > exp) return null;

    return { uid: decoded.uid, iat, exp };
  } catch {
    return null;
  }
}

export function verifyToken(token: string): string | null {
  return decodeVerifiedToken(token)?.uid ?? null;
}

export async function createSessionCookie(userId: string) {
  const token = signToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    expires: new Date(Date.now() + SESSION_TTL_MS),
  });
}

export async function renewSessionCookieIfNeeded(userId: string) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return;
    const decoded = decodeVerifiedToken(token);
    if (!decoded || decoded.uid !== userId) return;
    if (Date.now() - decoded.iat >= SLIDING_RENEW_INTERVAL_MS) {
      await createSessionCookie(userId);
    }
  } catch {
    // Ignore when called in read-only Server Component render context
  }
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = verifyToken(token);
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      // Exclude heavy Base64 portfolioImage1/2 from session hydration on every route
      // (cuts Vercel Fast Origin Transfer & DB egress by ~80-95%; loaded on /profil via GET /api/profile)
      talentProfile: {
        select: {
          id: true,
          userId: true,
          title: true,
          category: true,
          skills: true,
          bio: true,
          achievements: true,
          hourlyRate: true,
          experienceYears: true,
          radiusKm: true,
          availability: true,
          completedJobs: true,
          responseRate: true,
          ratingAvg: true,
          ratingCount: true,
          paymentMethods: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      recruiterProfile: true,
    },
  });

  // Immediately revoke access for accounts suspended by Admin
  if (!user || user.isSuspended) {
    return null;
  }

  // Keep user's green online dot fresh automatically on any authenticated page/API activity (max 1 write/min)
  const lastSeenMs = user.lastSeenAt ? new Date(user.lastSeenAt).getTime() : 0;
  if (!lastSeenMs || Date.now() - lastSeenMs > 60_000) {
    prisma.user
      .updateMany({
        where: { id: user.id },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => {});
  }

  return user;
}
