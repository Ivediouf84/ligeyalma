export interface CredibilityCheckInput {
  role?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  hasPhone?: boolean;
  fullName?: string | null;
  jobTitle?: string | null;
  skills?: string | null;
  bio?: string | null;
  experienceYears?: number | null;
  achievements?: string | null;
  portfolioImage1?: string | null;
  portfolioImage2?: string | null;
  companyName?: string | null;
  sector?: string | null;
  companyDescription?: string | null;
  quotaExhausted?: boolean;
}

export interface QuotaCheckInput {
  isPaid: boolean;
  remaining?: {
    messages: number | null;
    publications: number | null;
    proposals: number | null;
    favorites: number | null;
  } | null;
}

export function isFreeQuotaExhausted(quota?: QuotaCheckInput | null): boolean {
  if (!quota || quota.isPaid || !quota.remaining) return false;
  const remainingValues = [
    quota.remaining.messages,
    quota.remaining.publications,
    quota.remaining.proposals,
    quota.remaining.favorites,
  ];
  return remainingValues.some((v) => typeof v === "number" && v <= 0);
}

export interface CredibilityItem {
  id: string;
  label: string;
  points: number;
  done: boolean;
}

export interface CredibilityResult {
  score: number;
  rawScore: number;
  requiresSubscription: boolean;
  isCertifiedCredible: boolean;
  levelLabel: string;
  items: CredibilityItem[];
}

export function isCustomUploadedPhoto(url?: string | null): boolean {
  if (!url) return false;
  // Auto-generated initials avatars start with data:image/svg+xml
  return !url.startsWith("data:image/svg+xml");
}

export function computeProfileCredibility(
  input: CredibilityCheckInput
): CredibilityResult {
  const isRecruiterOnly =
    input.role === "RECRUITER" &&
    !input.jobTitle &&
    !input.skills &&
    !input.portfolioImage1 &&
    !input.portfolioImage2;

  const items: CredibilityItem[] = isRecruiterOnly
    ? [
        {
          id: "avatar",
          label: "Photo de profil ou logo",
          points: 20,
          done: isCustomUploadedPhoto(input.avatarUrl),
        },
        {
          id: "contact",
          label: "Identité & téléphone renseignés",
          points: 15,
          done: Boolean(
            input.fullName?.trim() &&
              (input.hasPhone || (input.phone && input.phone.trim().length >= 8))
          ),
        },
        {
          id: "company",
          label: "Nom d'entreprise / structure",
          points: 20,
          done: Boolean(input.companyName && input.companyName.trim().length >= 2),
        },
        {
          id: "sector",
          label: "Secteur d'activité renseigné",
          points: 15,
          done: Boolean(input.sector && input.sector.trim().length >= 2),
        },
        {
          id: "description",
          label: "Description de vos besoins / activité",
          points: 30,
          done: Boolean(input.companyDescription && input.companyDescription.trim().length >= 15),
        },
      ]
    : [
        {
          id: "avatar",
          label: "Photo de profil personnelle",
          points: 15,
          done: isCustomUploadedPhoto(input.avatarUrl),
        },
        {
          id: "contact",
          label: "Identité & téléphone renseignés",
          points: 10,
          done: Boolean(
            input.fullName?.trim() &&
              (input.hasPhone || (input.phone && input.phone.trim().length >= 8))
          ),
        },
        {
          id: "job",
          label: "Métier principal renseigné",
          points: 10,
          done: Boolean(input.jobTitle && input.jobTitle.trim().length >= 2),
        },
        {
          id: "experience",
          label: "Années d'expérience indiquées",
          points: 10,
          done: typeof input.experienceYears === "number" && input.experienceYears > 0,
        },
        {
          id: "bio",
          label: "Présentation & compétences détaillées",
          points: 15,
          done: Boolean(
            input.bio && input.bio.trim().length >= 20 && input.skills && input.skills.trim().length >= 3
          ),
        },
        {
          id: "achievements",
          label: "Description de vos réalisations écrite",
          points: 15,
          done: Boolean(input.achievements && input.achievements.trim().length >= 15),
        },
        {
          id: "photo1",
          label: "Photo réalisation / logo n°1",
          points: 15,
          done: Boolean(input.portfolioImage1),
        },
        {
          id: "photo2",
          label: "Photo réalisation / logo n°2",
          points: 10,
          done: Boolean(input.portfolioImage2),
        },
      ];

  const rawScore = items.reduce((sum, item) => sum + (item.done ? item.points : 0), 0);
  const requiresSubscription = Boolean(input.quotaExhausted);
  const score = requiresSubscription ? Math.min(rawScore, 90) : rawScore;
  const isCertifiedCredible = !requiresSubscription && score >= 85;
  const levelLabel = requiresSubscription
    ? "Quota gratuit épuisé — Abonnez-vous (plafonné à 90 %)"
    : score >= 85
    ? "Certifié Crédible"
    : score >= 60
    ? "Profil Avancé (presque certifié)"
    : score >= 35
    ? "Profil Intermédiaire"
    : "Profil Débutant — À compléter";

  return {
    score,
    rawScore,
    requiresSubscription,
    isCertifiedCredible,
    levelLabel,
    items,
  };
}
