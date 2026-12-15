import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { extractLast9Digits } from "@/lib/security";

export const talentOfDaySchema = z.object({
  firstName: z.string().trim().min(2, "Prénom requis (min. 2 caractères)").max(80),
  lastName: z.string().trim().min(2, "Nom requis (min. 2 caractères)").max(80),
  trade: z.string().trim().min(2, "Métier requis (min. 2 caractères)").max(120),
  experience: z
    .string()
    .trim()
    .min(10, "Décrivez les expériences (min. 10 caractères)")
    .max(4000),
  photoUrl: z.string().nullable().optional(),
  contactPhone: z.string().trim().min(7, "Numéro de contact requis").max(40),
  linkedUserId: z.string().trim().nullable().optional(),
  tiktokUrl: z.string().trim().max(400).optional().default(""),
  youtubeUrl: z.string().trim().max(400).optional().default(""),
  facebookUrl: z.string().trim().max(400).optional().default(""),
  websiteUrl: z.string().trim().max(400).optional().default(""),
});

export function normalizeExternalHttpUrl(raw?: string | null): {
  valid: boolean;
  value: string;
} {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { valid: true, value: "" };
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return { valid: false, value: "" };
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, value: "" };
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return { valid: false, value: "" };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, value: "" };
  }
}

export async function resolveLinkedUserId(
  explicitUserId: string | null | undefined,
  contactPhone: string
): Promise<string | null> {
  if (explicitUserId) {
    const found = await prisma.user.findFirst({
      where: { id: explicitUserId, isSuspended: false },
      select: { id: true },
    });
    if (found) return found.id;
  }
  const last9 = extractLast9Digits(contactPhone);
  if (last9.length >= 9) {
    const byPhone = await prisma.user.findFirst({
      where: { isSuspended: false, phone: { endsWith: last9 } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (byPhone) return byPhone.id;
  }
  return null;
}
