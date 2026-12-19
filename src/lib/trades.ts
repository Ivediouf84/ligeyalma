export interface TradeDomain {
  id: string;
  name: string;
  trades: string[];
}

const RAW_TRADE_DOMAINS: TradeDomain[] = [
  {
    id: "btp",
    name: "Bâtiment, Construction & BTP",
    trades: [
      "Architecte / Dessinateur BTP",
      "Carreleur",
      "Charpentier",
      "Conducteur de travaux",
      "Couvreur & Étanchéité",
      "Déboucheur (Canalisations & Fosses)",
      "Électricien bâtiment",
      "Ferronnier",
      "Foreur & Puisatier",
      "Frigoriste",
      "Maçon",
      "Manœuvre chantier",
      "Menuisier aluminium",
      "Menuisier bois",
      "Menuisier métallique & Soudeur",
      "Peintre bâtiment",
      "Plombier",
      "Serrurier",
      "Staffeur & Plâtrier",
      "Technicien Climatisation & Froid",
      "Technicien Énergie Solaire",
      "Topographe & Géomètre",
      "Vidangeur (Fosses septiques)",
      "Vitrier",
    ],
  },
  {
    id: "maison",
    name: "Maison, Entretien & Services à Domicile",
    trades: [
      "Aide aux personnes âgées",
      "Bricoleur / Homme à tout faire",
      "Cuisinier / Cuisinière",
      "Désinsectiseur & Dératisation",
      "Femme de ménage",
      "Gardien / Agent de sécurité",
      "Jardinier & Paysagiste",
      "Lingère & Repassage",
      "Nettoyage canapés & tapis",
      "Nettoyage vitres & bureaux",
      "Nounou & Garde d'enfants",
      "Pisciniste",
    ],
  },
  {
    id: "auto-transport",
    name: "Mécanique, Auto, Moto & Transport",
    trades: [
      "Car rapide / Ndiaga Ndiaye (Chauffeur)",
      "Chauffeur Jakarta",
      "Chauffeur poids lourd / Camion",
      "Chauffeur privé / VTC / Yango",
      "Climatisation auto",
      "Déménageur",
      "Diagnostic électronique OBD",
      "Électricien auto",
      "Lavage auto mobile",
      "Livreur & Coursier colis",
      "Mécanicien automobile",
      "Mécanicien moto & Jakarta",
      "Moniteur auto-école",
      "Peintre auto",
      "Taxi bagages / Transporteur",
      "Taximan / Taxi",
      "Thiak-Thiak / Livreur moto",
      "Tôlier & Carrossier",
      "Vulcanisateur & Pneumatique",
    ],
  },
  {
    id: "tech-digital",
    name: "Informatique, Tech & Digital",
    trades: [
      "Administrateur Réseau & Systèmes",
      "Community Manager",
      "Créateur de contenu / Influenceur",
      "Data Analyst & IA",
      "Designer UI/UX",
      "Développeur Mobile (Android / iOS)",
      "Développeur Web",
      "Formateur Informatique",
      "Infographiste & Graphiste",
      "Installateur Caméras CCTV & Alarme",
      "Installateur Fibre & Wi-Fi",
      "Maintenance PC & Mac",
      "Marketing Digital",
      "Monteur Vidéo",
      "Opérateur de saisie",
      "Rédacteur Web & Copywriter",
      "Référenceur SEO",
      "Réparateur Smartphones",
      "Tiktokeur / Créateur TikTok",
    ],
  },
  {
    id: "beaute-mode",
    name: "Beauté, Mode, Couture & Bien-être",
    trades: [
      "Brodeur",
      "Coach sportif & Fitness",
      "Coiffeur & Barbier",
      "Coiffeuse (Tresses, Nattes, Perruques)",
      "Cordonnier",
      "Couturière femme & Styliste",
      "Esthéticienne & Soins visage",
      "Manucure, Pédicure & Onglerie",
      "Maquilleuse professionnelle",
      "Masseur / Bien-être",
      "Modéliste",
      "Tailleur homme (Boubous, Costumes)",
    ],
  },
  {
    id: "evenementiel-cuisine",
    name: "Restauration, Cuisine & Événementiel",
    trades: [
      "Chef cuisinier",
      "Décorateur mariages & événements",
      "Dibiterie / Grillardin",
      "DJ & Animateur",
      "Hôtesse d'accueil",
      "Location bâches & chaises",
      "Organisateur d'événements",
      "Pâtissier & Boulanger",
      "Photographe",
      "Préparateur jus (Bissap, Bouye)",
      "Serveur / Serveuse",
      "Sonorisateur",
      "Traiteur cérémonies (Mariage, Baptême)",
      "Vidéaste, Cadreur & Drone",
    ],
  },
  {
    id: "finance-admin",
    name: "Finance, Comptabilité, RH & Droit",
    trades: [
      "Agent d'assurance",
      "Assistant(e) de direction",
      "Assistant(e) RH",
      "Auditeur financier",
      "Comptable SYSCOHADA",
      "Conseiller fiscal",
      "Écrivain public",
      "Expert-comptable",
      "Formaliste (NINEA / RCCM)",
      "Gestionnaire de paie",
      "Juriste & Conseil",
      "Recruteur",
      "Secrétaire bureautique",
      "Traducteur & Interprète",
    ],
  },
  {
    id: "commerce-immo",
    name: "Commerce, Vente, Immobilier & Logistique",
    trades: [
      "Agent immobilier & Courtier",
      "Agent Import-Export",
      "Animateur commercial",
      "Bana-Bana / Commerçant",
      "Boutiquier / Gérant boutique",
      "Caissier / Caissière",
      "Cariste",
      "Commercial terrain",
      "Déclarant en douane & Transitaire",
      "Gestionnaire de biens & Syndic",
      "Magasinier & Gestionnaire de stock",
      "Téléconseiller / Call center",
      "Vendeuse / Vendeur",
      "Vendeuse en ligne (WhatsApp / TikTok)",
    ],
  },
  {
    id: "education",
    name: "Éducation, Cours Particuliers & Formation",
    trades: [
      "Coach scolaire & orientation",
      "Formateur bureautique (Excel, Word)",
      "Formateur langues (Wolof, Français, Anglais)",
      "Instituteur / Soutien primaire",
      "Professeur d'Anglais",
      "Professeur d'Arabe & Coran",
      "Professeur d'Économie & Compta",
      "Professeur de Français",
      "Professeur de Mathématiques",
      "Professeur de Physique-Chimie",
      "Professeur de SVT",
      "Répétiteur à domicile (BFEM / BAC)",
    ],
  },
  {
    id: "sante",
    name: "Santé & Paramédical",
    trades: [
      "Aide-soignant(e)",
      "Ambulancier",
      "Auxiliaire de pharmacie",
      "Infirmier / Infirmière",
      "Kinésithérapeute",
      "Nutritionniste & Diététicien",
      "Opticien",
      "Psychologue",
      "Sage-femme",
    ],
  },
  {
    id: "agriculture",
    name: "Agriculture, Élevage, Pêche & Agroalimentaire",
    trades: [
      "Apiculteur",
      "Conducteur de tracteur",
      "Éleveur & Aviculteur",
      "Ingénieur agronome",
      "Maraîcher & Ouvrier agricole",
      "Pêcheur & Mareyeur",
      "Technicien irrigation",
      "Transformateur agroalimentaire",
      "Vétérinaire & Auxiliaire",
    ],
  },
  {
    id: "reparation-artisanat",
    name: "Réparation Électroménager & Artisanat",
    trades: [
      "Bijoutier & Orfèvre",
      "Imprimeur & Sérigraphe",
      "Réparateur fours & cuisinières",
      "Réparateur frigos & congélateurs",
      "Réparateur groupes électrogènes",
      "Réparateur machines à laver",
      "Réparateur TV & Audio",
      "Sculpteur & Artisan d'art",
      "Tapissier & Rembourreur",
    ],
  },
  {
    id: "tourisme",
    name: "Hôtellerie, Tourisme & Loisirs",
    trades: [
      "Agent de voyages",
      "Animateur touristique",
      "Gérant meublé / Airbnb",
      "Gouvernante & Femme de chambre",
      "Guide touristique Sénégal",
      "Maître-nageur",
      "Réceptionniste d'hôtel",
    ],
  },
  {
    id: "industrie-securite",
    name: "Industrie, Énergie, Mines & Sécurité",
    trades: [
      "Agent de gardiennage & Vigile",
      "Agent sécurité incendie",
      "Chaudronnier",
      "Conducteur d'engins (Pelle, Grue)",
      "Électromécanicien",
      "Maître-chien",
      "Soudeur industriel",
      "Technicien HSE",
      "Technicien maintenance industrielle",
    ],
  },
];

const frCompare = (a: string, b: string) =>
  a.localeCompare(b, "fr", { sensitivity: "base" });

export function normalizeSearchText(input: string): string {
  return (input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[-_/'’(),.]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

export const TRADE_DOMAINS: TradeDomain[] = RAW_TRADE_DOMAINS.map((d) => ({
  ...d,
  trades: [...d.trades].sort(frCompare),
})).sort((a, b) => frCompare(a.name, b.name));

export const ALL_DOMAIN_NAMES = [
  "Tous les domaines",
  ...TRADE_DOMAINS.map((d) => d.name),
];

export function getTradesByDomain(domainName: string): string[] {
  if (!domainName || domainName === "Tous les domaines" || domainName === "Tous les métiers") {
    return ALL_TRADES;
  }
  const found = TRADE_DOMAINS.find((d) => d.name === domainName);
  return found ? [...found.trades].sort(frCompare) : [];
}

export const ALL_TRADES: string[] = Array.from(
  new Set(TRADE_DOMAINS.flatMap((d) => d.trades))
).sort(frCompare);

export const TOTAL_TRADES_COUNT = ALL_TRADES.length;
