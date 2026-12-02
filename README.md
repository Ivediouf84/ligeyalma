# Ligéyalma — Connecter • Trouver • Réussir

Application SaaS de mise en relation géolocalisée pour **tous les métiers au Sénégal**.
Chaque utilisateur choisit sa ville/quartier (ou sa position GPS) et un rayon en kilomètres pour localiser sur une carte interactive les travailleurs/artisans disponibles ou les clients/recruteurs qui ont besoin d'un service.

## Fonctionnalités
- **Carte des talents (`/carte-talents`)** : carte interactive du Sénégal avec cercle de rayon dynamique (2 km à 60 km ou Tout le Sénégal), filtres par métier, compétence, tri par proximité/note/tarif FCFA et fiche flottante interactive.
- **Carte des recruteurs (`/carte-recruteurs`)** : localisation des particuliers, PME et entreprises actives à proximité.
- **Offres & Besoins (`/offres`)** : publication de besoins géolocalisés en FCFA, soumission de devis, acceptation/refus.
- **Matching IA (`/matching`)** : score de compatibilité combinant proximité, métier, compétences, budget et disponibilité.
- **Messagerie directe (`/messages`)** & **Favoris (`/favoris`)**.
- **Abonnements SaaS (`/abonnement`)** : Gratuit, Pass Pro (5 000 FCFA/mois), Entreprise (15 000 FCFA/mois) — Wave / Orange Money / Yas.

## Déploiement Production (100 % gratuit)
- **Base de données** : Supabase PostgreSQL (`eu-west-3`, Paris)
- **Hébergement HTTPS** : Vercel (déploiement continu depuis GitHub `Ivediouf84/ligeyalma`)
- **Carte & Géocodage** : Leaflet + OpenStreetMap + Nominatim (100 % gratuit)
- **Paiements Mobile Money** : Wave, Orange Money, Yas / Free Money, PayTech IPN Webhook

## Démarrage rapide
```bash
npm install
npm run db:setup
npm run dev
```

Puis ouvrez http://localhost:3000.

## Comptes de démonstration (mot de passe : `ligeyalma123`)
- **Ibou Diouf** (`ibou.diouf@ligeyalma.sn`) — Double compte Client + Prestataire (Dakar Plateau)
- **Mamadou Ndiaye** (`mamadou.ndiaye@senemploi.sn`) — Recruteur Senemploi SA (Dakar Plateau)
- **Aïssatou Diallo** (`aissatou.diallo@ligeyalma.sn`) — Comptable (Dakar Plateau)
