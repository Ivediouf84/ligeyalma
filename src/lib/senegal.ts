import { ALL_SENEGAL_PLACES } from "./senegal-geo";
import { ALL_DOMAIN_NAMES, TRADE_DOMAINS } from "./trades";

export interface SenegalLocation {
  id: string;
  label: string;
  region: string;
  arrondissement: string;
  city: string;
  neighborhood: string;
  lat: number;
  lng: number;
}

export const SENEGAL_LOCATIONS: SenegalLocation[] = ALL_SENEGAL_PLACES.map((p) => ({
  id: p.id,
  label: `${p.region} › ${p.commune} — ${p.quartier}`,
  region: p.region,
  arrondissement: p.arrondissement,
  city: p.commune,
  neighborhood: p.quartier,
  lat: p.lat,
  lng: p.lng,
}));

export const RADIUS_OPTIONS = [
  { value: 0.2, label: "Rayon : 200 m" },
  { value: 0.5, label: "Rayon : 500 m" },
  { value: 1, label: "Rayon : 1 km" },
  { value: 2, label: "Rayon : 2 km" },
  { value: 5, label: "Rayon : 5 km" },
  { value: 10, label: "Rayon : 10 km" },
  { value: 15, label: "Rayon : 15 km" },
  { value: 20, label: "Rayon : 20 km" },
  { value: 50, label: "Rayon : 50 km" },
  { value: 100, label: "Rayon : 100 km" },
  { value: 250, label: "Rayon : 250 km" },
  { value: 700, label: "Rayon : 700 km (Tout le Sénégal)" },
];

export const JOB_CATEGORIES = ALL_DOMAIN_NAMES;

export const COMPANY_TYPES = [
  "Tous les types",
  "Particulier",
  "PME",
  "Grande Entreprise",
  "Agence RH",
  "Startup",
  "Association / ONG",
];

export const ALL_SKILLS = [
  "Tous les métiers",
  ...TRADE_DOMAINS.flatMap((d) => d.trades),
];

export interface PricingPlan {
  code: "TALENT_1000" | "PARTICULIER_1000" | "PASS_2000_5M" | "ENTREPRISE_5000";
  name: string;
  audience: string;
  priceFcfa: number;
  badge: string;
  periodLabel: string;
  popular?: boolean;
  description: string;
  features: string[];
}

export const LIGEYALMA_PLANS: PricingPlan[] = [
  {
    code: "TALENT_1000",
    name: "Pass Chercheur de Travail",
    audience: "Travailleurs, artisans, freelances & chercheurs d'emploi",
    priceFcfa: 1000,
    badge: "1 000 FCFA",
    periodLabel: "/ mois",
    popular: true,
    description:
      "Soyez visible sur la carte géolocalisée dans tout le Sénégal et répondez sans limite aux besoins près de chez vous.",
    features: [
      "10 publications (offres & besoins) par mois",
      "Profil maintenu à 100 % sur la plateforme",
      "Visibilité prioritaire sur la Carte des Talents (14 régions)",
      "Badge « Travailleur Vérifié Ligéyalma »",
      "Envoi illimité de devis et messages directs",
      "Accès au matching géolocalisé Wuutal ligeykat",
    ],
  },
  {
    code: "PASS_2000_5M",
    name: "Pass 5 Mois (2 000 F / 5 mois)",
    audience: "Offre avantageuse — Travailleurs & Particuliers",
    priceFcfa: 2000,
    badge: "2 000 FCFA",
    periodLabel: "/ 5 mois",
    popular: true,
    description:
      "Payez 2 000 FCFA une seule fois et restez abonné pendant 5 mois complets avec votre profil à 100 % visible partout.",
    features: [
      "Valable 5 mois complets (400 FCFA / mois seulement)",
      "10 publications (offres & besoins) par mois pendant 5 mois",
      "Profil maintenu à 100 % et visible en priorité",
      "Messagerie directe, devis & favoris illimités",
      "Badge « Membre Vérifié Ligéyalma »",
      "Accès complet à Wuutal ligeykat & Wonel sa ligey",
    ],
  },
  {
    code: "PARTICULIER_1000",
    name: "Pass Particulier",
    audience: "Particuliers qui cherchent un travailleur ou un service",
    priceFcfa: 1000,
    badge: "1 000 FCFA",
    periodLabel: "/ mois",
    description:
      "Trouvez rapidement un plombier, électricien, ménage, mécanicien, prof ou tout autre métier dans votre rayon.",
    features: [
      "10 publications (offres & besoins) par mois",
      "Profil maintenu à 100 % sur la plateforme",
      "Accès direct aux numéros & messagerie de tous les métiers",
      "Filtres précis : Région, Commune, Quartier & Rayon km",
      "Comparaison illimitée de devis en FCFA",
      "Matching instantané Wuutal ligeykat autour de votre GPS",
    ],
  },
  {
    code: "ENTREPRISE_5000",
    name: "Pass Entreprise & Recruteur",
    audience: "PME, Grandes Entreprises, Cabinets & Agences RH",
    priceFcfa: 5000,
    badge: "5 000 FCFA",
    periodLabel: "/ illimité",
    description:
      "Recrutez efficacement dans toutes les 14 régions du Sénégal et apparaissez sur la Carte des Recruteurs vérifiés.",
    features: [
      "Badge « Entreprise Vérifiée » sur la Carte des Recruteurs",
      "Offres d'emploi & missions illimitées multi-domaines",
      "Recherche avancée sur tous les métiers et 14 régions",
      "Accès illimité à Wuutal ligeykat multi-postes",
      "Suivi des candidatures, favoris et messagerie directe",
    ],
  },
];

export function formatFCFA(amount: number): string {
  return new Intl.NumberFormat("fr-SN").format(amount) + " FCFA";
}

export function getPlanLabel(planCode: string): string {
  const found = LIGEYALMA_PLANS.find((p) => p.code === planCode);
  if (found) return `${found.name} (${formatFCFA(found.priceFcfa)})`;
  if (planCode === "FREE") return "Gratuit";
  return planCode;
}
