import { TRADE_DOMAINS } from "@/lib/trades";

export type ClassifiedProfileKind = "RECRUITER" | "TALENT" | "BOTH";

export interface RoleClassificationResult {
  suggestedRole: ClassifiedProfileKind;
  label: string;
  confidence: "high" | "medium" | "low";
  reason: string;
}

function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const RECRUITER_KEYWORDS = [
  "recruteur",
  "recruteuse",
  "recrutement",
  "ressources humaines",
  "drh",
  "responsable rh",
  "charge rh",
  "assistant rh",
  "assistante rh",
  "directeur",
  "directrice",
  "gerant",
  "gerante",
  "pdg",
  "dg",
  "ceo",
  "patron",
  "patronne",
  "chef d'entreprise",
  "chef dentreprise",
  "entrepreneur",
  "entrepreneure",
  "entrepreneuse",
  "fondateur",
  "fondatrice",
  "proprietaire",
  "employeur",
  "entreprise",
  "societe",
  "agence",
  "cabinet",
  "association",
  "ong",
  "client",
  "particulier",
  "promoteur",
  "bailleur",
  "investisseur",
  "president",
  "presidente",
  "administrateur",
  "responsable",
  "manager",
  "superviseur",
  "commercant",
  "commercante",
  "boutiquier",
  "grossiste",
  "importateur",
  "exportateur",
];

// Build flat normalized set of operational / artisan / freelance trades
const ALL_TRADES_NORMALIZED: string[] = TRADE_DOMAINS.flatMap((d) =>
  d.trades.map((t) => normalizeText(t))
).filter(
  (t) => !t.includes("recruteur") && !t.includes("assistant rh") && !t.includes("assistant(e) rh")
);

/**
 * Formule de séparation automatique Recruteur vs Talent à partir du métier d'inscription
 * (et éventuellement du nom d'entreprise).
 */
export function classifyRoleFromJob(
  jobTitle: string,
  companyName?: string
): RoleClassificationResult {
  const normJob = normalizeText(jobTitle || "");
  const normCompany = normalizeText(companyName || "");

  if (!normJob && !normCompany) {
    return {
      suggestedRole: "BOTH",
      label: "Talent & Recruteur (Les deux)",
      confidence: "low",
      reason: "Renseignez votre métier pour détecter automatiquement votre profil.",
    };
  }

  // 1. Check explicit recruiter / employer / manager keywords in jobTitle
  const matchedRecruiterKw = RECRUITER_KEYWORDS.find((kw) => {
    if (kw.length <= 3) {
      // Short acronyms like rh, drh, pdg, dg, ceo, ong must match as whole words
      const re = new RegExp(`(^|[^a-z0-9])${kw}([^a-z0-9]|$)`, "i");
      return re.test(normJob);
    }
    return normJob.includes(kw);
  });

  if (matchedRecruiterKw) {
    return {
      suggestedRole: "RECRUITER",
      label: "Recruteur",
      confidence: "high",
      reason: `Le métier « ${jobTitle.trim()} » correspond à un profil Recruteur / Employeur.`,
    };
  }

  // 2. Check against the 171 operational / artisan / professional trades
  const matchedTrade = ALL_TRADES_NORMALIZED.find(
    (trade) =>
      trade === normJob ||
      (normJob.length >= 4 && trade.includes(normJob)) ||
      (trade.split(" ")[0].length >= 4 && normJob.includes(trade.split(" ")[0]))
  );

  if (matchedTrade) {
    if (normCompany.length >= 2) {
      return {
        suggestedRole: "BOTH",
        label: "Talent & Recruteur (Les deux)",
        confidence: "medium",
        reason: `Métier prestataire (« ${jobTitle.trim()} ») + entreprise (« ${companyName?.trim()} ») : le statut « Les deux » est idéal.`,
      };
    }
    return {
      suggestedRole: "TALENT",
      label: "Talent",
      confidence: "high",
      reason: `Le métier « ${jobTitle.trim()} » correspond à un profil Talent / Prestataire.`,
    };
  }

  // 3. Company name filled without a clear artisan trade => Recruiter
  if (normCompany.length >= 2) {
    return {
      suggestedRole: "RECRUITER",
      label: "Recruteur",
      confidence: "medium",
      reason: `Entreprise renseignée (« ${companyName?.trim()} ») : profil Recruteur détecté.`,
    };
  }

  // 4. Fallback for custom operational trade text => Talent
  if (normJob.length >= 3) {
    return {
      suggestedRole: "TALENT",
      label: "Talent",
      confidence: "medium",
      reason: `Métier « ${jobTitle.trim()} » classé comme profil Talent (vous pouvez aussi cocher « Les deux »).`,
    };
  }

  return {
    suggestedRole: "BOTH",
    label: "Talent & Recruteur (Les deux)",
    confidence: "low",
    reason: "Le statut « Les deux » vous permet d'être à la fois Talent et Recruteur.",
  };
}
