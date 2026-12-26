import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Installer l'application Ligéyalma (Android & iPhone) — Gratuit",
  description:
    "Ouvrez la fenêtre d'installation Ligéyalma et ajoutez l'application en 1 clic sur votre téléphone : 171 métiers au Sénégal, carte GPS et messagerie directe.",
  openGraph: {
    title: "Installer l'application Ligéyalma",
    description:
      "Connecter • Trouver • Réussir — Installez l'application Ligéyalma en 1 clic sur Android ou iPhone.",
    url: "https://ligeyalma.netlify.app/installer",
    siteName: "Ligéyalma",
    locale: "fr_SN",
    type: "website",
    images: [
      {
        url: "https://ligeyalma.netlify.app/icons/icon-512.png?v=3",
        width: 512,
        height: 512,
        alt: "Logo Ligéyalma Sénégal",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Installer Ligéyalma — App Sénégal",
    description: "Installez l'application directement en 1 clic sur Android ou iPhone.",
    images: ["https://ligeyalma.netlify.app/icons/icon-512.png?v=3"],
  },
};

export default function InstallerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
