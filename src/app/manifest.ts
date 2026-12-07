import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Ligéyalma — Connecter • Trouver • Réussir",
    short_name: "Ligéyalma",
    description:
      "Trouvez un prestataire, un artisan, un emploi ou un client autour de vous dans les 14 régions du Sénégal.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    dir: "ltr",
    background_color: "#062514",
    theme_color: "#16a34a",
    lang: "fr",
    prefer_related_applications: false,
    categories: ["business", "productivity", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192.png?v=3",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png?v=3",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512.png?v=3",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png?v=3",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Carte des Talents",
        short_name: "Talents",
        url: "/carte-talents",
        icons: [{ src: "/icons/icon-192.png?v=3", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Offres & Besoins",
        short_name: "Offres",
        url: "/offres",
        icons: [{ src: "/icons/icon-192.png?v=3", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
