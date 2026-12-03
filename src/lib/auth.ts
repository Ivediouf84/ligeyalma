import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { safeEqualStrings } from "./security";

const SESSION_COOKIE = "ligeyalma_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days (reduced from 30 days)
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "FATAL SECURITY CONFIG: SESSION_SECRET manquant ou inférieur à 32 caractères en production."
      );
    }
    // Local development fallback only (never allowed in production)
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

export function verifyToken(token: string): string | null {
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

    // Enforce strict server-side expiration (supports both exp and legacy iat fallback during rolling deploy)
    const now = Date.now();
    if (typeof decoded.exp === "number") {
      if (now > decoded.exp) return null;
    } else if (typeof decoded.iat === "number") {
      if (now - decoded.iat > SESSION_TTL_MS) return null;
    } else {
      return null;
    }

    return decoded.uid;
  } catch {
    return null;
  }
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
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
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
      talentProfile: true,
      recruiterProfile: true,
    },
  });

  // Immediately revoke access for accounts suspended by Admin
  if (!user || user.isSuspended) {
    return null;
  }

  return user;
}
