"use client";

import React from "react";
import { ExternalLink, Globe } from "lucide-react";

const URL_TOKEN_RE =
  /(https?:\/\/[^\s<>"{}|\\^`[\]]+|www\.[^\s<>"{}|\\^`[\]]+|[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|sn|fr|org|net|io|app|co|tv|me|ly|be|watch|info|biz|shop|store|site|online|tech|dev|ai|edu|gov)(?:\/[^\s<>"{}|\\^`[\]]*)?)/gi;

const TRAILING_PUNCT_RE = /[.,;:!?\])"'»]+$/;

export interface DetectedExternalLink {
  href: string;
  rawDisplay: string;
  platformLabel: string;
  badgeClass: string;
}

function sanitizeHttpHref(rawCandidate: string): string | null {
  const cleaned = rawCandidate.trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return null;
  }

  const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function classifyHost(href: string): { platformLabel: string; badgeClass: string } {
  try {
    const host = new URL(href).hostname.replace(/^www\./, "").toLowerCase();
    if (host.includes("tiktok.com")) {
      return {
        platformLabel: "TikTok",
        badgeClass: "bg-slate-900 hover:bg-slate-800 text-white border-slate-900",
      };
    }
    if (host.includes("facebook.com") || host === "fb.com" || host === "fb.watch") {
      return {
        platformLabel: "Facebook",
        badgeClass: "bg-blue-600 hover:bg-blue-700 text-white border-blue-600",
      };
    }
    if (host.includes("youtube.com") || host === "youtu.be") {
      return {
        platformLabel: "YouTube",
        badgeClass: "bg-red-600 hover:bg-red-700 text-white border-red-600",
      };
    }
    if (host.includes("instagram.com") || host === "instagr.am") {
      return {
        platformLabel: "Instagram",
        badgeClass:
          "bg-gradient-to-r from-pink-600 to-amber-500 hover:brightness-105 text-white border-pink-600",
      };
    }
    if (host === "wa.me" || host.includes("whatsapp.com")) {
      return {
        platformLabel: "WhatsApp",
        badgeClass: "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600",
      };
    }
    if (host.includes("linkedin.com")) {
      return {
        platformLabel: "LinkedIn",
        badgeClass: "bg-sky-700 hover:bg-sky-800 text-white border-sky-700",
      };
    }
    if (host === "x.com" || host.includes("twitter.com")) {
      return {
        platformLabel: "X / Twitter",
        badgeClass: "bg-slate-800 hover:bg-slate-900 text-white border-slate-800",
      };
    }
    return {
      platformLabel: host.length > 26 ? `${host.slice(0, 23)}...` : host,
      badgeClass: "bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300",
    };
  } catch {
    return {
      platformLabel: "Ouvrir le lien",
      badgeClass: "bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300",
    };
  }
}

export function extractLinksFromText(text: string): DetectedExternalLink[] {
  if (!text) return [];
  const seen = new Set<string>();
  const results: DetectedExternalLink[] = [];
  const re = new RegExp(URL_TOKEN_RE.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = re.exec(text)) !== null) {
    const startIdx = match.index;
    const prevChar = startIdx > 0 ? text[startIdx - 1] : "";
    if (prevChar === "@" || /[a-zA-Z0-9]/.test(prevChar)) {
      continue;
    }
    const raw = match[0].replace(TRAILING_PUNCT_RE, "");
    const href = sanitizeHttpHref(raw);
    if (!href || seen.has(href)) continue;
    seen.add(href);
    const { platformLabel, badgeClass } = classifyHost(href);
    results.push({ href, rawDisplay: raw, platformLabel, badgeClass });
  }

  return results;
}

export function LinkedText({
  text,
  linkClassName = "font-bold text-sky-700 hover:text-sky-900 underline decoration-sky-400 underline-offset-2 break-all",
}: {
  text: string;
  linkClassName?: string;
}) {
  if (!text) return null;

  const nodes: React.ReactNode[] = [];
  const re = new RegExp(URL_TOKEN_RE.source, "gi");
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(text)) !== null) {
    const matchStart = match.index;
    const prevChar = matchStart > 0 ? text[matchStart - 1] : "";
    if (prevChar === "@" || /[a-zA-Z0-9]/.test(prevChar)) {
      continue;
    }

    const fullMatch = match[0];
    const cleanToken = fullMatch.replace(TRAILING_PUNCT_RE, "");
    const trailingPunct = fullMatch.slice(cleanToken.length);
    const href = sanitizeHttpHref(cleanToken);

    if (!href) continue;

    if (matchStart > lastIndex) {
      nodes.push(text.slice(lastIndex, matchStart));
    }

    nodes.push(
      <a
        key={`${matchStart}-${href}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={linkClassName}
        title={`Ouvrir ${href}`}
      >
        {cleanToken}
      </a>
    );

    if (trailingPunct) {
      nodes.push(trailingPunct);
    }

    lastIndex = matchStart + fullMatch.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes.length > 0 ? nodes : text}</>;
}

export function ExternalLinksBar({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const links = extractLinksFromText(text);
  if (links.length === 0) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 pt-1"
      onClick={(e) => e.stopPropagation()}
    >
      {links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={`btn-modern inline-flex items-center gap-1 rounded-full border font-extrabold transition ${
            compact ? "px-2.5 py-1 text-[10px]" : "px-3 py-1.5 text-[11px]"
          } ${link.badgeClass}`}
          title={link.href}
        >
          <Globe className="h-3 w-3 shrink-0" />
          <span>{link.platformLabel}</span>
          <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-85" />
        </a>
      ))}
    </div>
  );
}
