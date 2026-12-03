import crypto from "crypto";
import { getAppSettings } from "./quotas";
import { isAllowedAdminUser } from "./admin-guard";

// ============================================================================
// 1. Cryptographic constant-time comparison
// ============================================================================
export function safeEqualStrings(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ============================================================================
// 2. Senegal phone canonicalization (prevents duplicate accounts & login shadowing)
// ============================================================================
export function normalizePhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00") && digits.length >= 11) {
    digits = digits.slice(2);
  }
  if (digits.length === 9) {
    return `221${digits}`;
  }
  // If user entered extra prefix before 221 + 9 digits
  if (digits.length > 12 && digits.endsWith(digits.slice(-9))) {
    const last12 = digits.slice(-12);
    if (last12.startsWith("221")) return last12;
  }
  return digits;
}

export function extractLast9Digits(raw: string): string {
  const digits = normalizePhoneDigits(raw);
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

export function isValidSenegalOrIntlPhone(raw: string): boolean {
  const digits = normalizePhoneDigits(raw);
  return digits.length >= 9 && digits.length <= 15;
}

export function formatCanonicalPhone(raw: string): string {
  const digits = normalizePhoneDigits(raw);
  if (digits.startsWith("221") && digits.length === 12) {
    const local = digits.slice(3);
    return `+221 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  }
  return `+${digits}`;
}

// ============================================================================
// 3. Strict uploaded image validation (blocks SVG XSS & arbitrary external URLs)
// ============================================================================
export const MAX_UPLOADED_IMAGE_CHARS = 600_000;
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export function isValidUploadedImage(val?: string | null): boolean {
  if (val === undefined || val === null || val === "") return true;
  if (val.length > MAX_UPLOADED_IMAGE_CHARS) return false;
  return SAFE_DATA_IMAGE_RE.test(val);
}

export function makeSafeInitialsAvatar(firstName: string, lastName: string): string {
  const rawInitials = ((firstName[0] || "L") + (lastName[0] || "")).toUpperCase();
  const cleanInitials = rawInitials.replace(/[^A-Z0-9]/g, "") || "LG";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="#15803d"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="46" fill="#ffffff">${cleanInitials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ============================================================================
// 4. Coordinate privacy rounding (~110m precision for public map display)
// ============================================================================
export function roundPublicCoord(val: number): number {
  return Math.round(val * 1000) / 1000;
}

// ============================================================================
// 5. Bounded in-memory sliding-window rate limiter (100% free, zero OOM risk)
// ============================================================================
interface RateBucket {
  count: number;
  resetAt: number;
}

const MAX_RATE_BUCKETS = 5000;
const globalForRate = globalThis as unknown as {
  __ligeyalmaRateBuckets?: Map<string, RateBucket>;
};
const rateBuckets = globalForRate.__ligeyalmaRateBuckets ?? new Map<string, RateBucket>();
globalForRate.__ligeyalmaRateBuckets = rateBuckets;

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  // Opportunistic bounded pruning to avoid unbounded memory growth
  if (rateBuckets.size >= MAX_RATE_BUCKETS) {
    for (const [k, b] of rateBuckets.entries()) {
      if (now >= b.resetAt) rateBuckets.delete(k);
    }
    if (rateBuckets.size >= MAX_RATE_BUCKETS) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey) rateBuckets.delete(oldestKey);
    }
  }

  const existing = rateBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

// ============================================================================
// 6. Server-side maintenance mode enforcement for write endpoints
// ============================================================================
export async function checkMaintenanceBlock(
  user?: { isAdmin?: boolean; phone?: string | null; email?: string | null } | null
): Promise<string | null> {
  if (isAllowedAdminUser(user)) return null;
  const settings = await getAppSettings();
  if (settings.maintenanceMode) {
    return settings.maintenanceMessage || "Maintenance en cours sur Ligéyalma. Veuillez réessayer plus tard.";
  }
  return null;
}
