import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Télécharger & Installer Ligéyalma (Android & iPhone) — Gratuit",
  description:
    "Installez l'application officielle Ligéyalma directement sur votre téléphone : 171 métiers au Sénégal, carte GPS en direct, Wave & Orange Money.",
  openGraph: {
    title: "Installer l'application Ligéyalma sur votre téléphone",
    description:
      "Connecter • Trouver • Réussir — Travailleurs, artisans et recruteurs partout au Sénégal.",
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
    title: "Télécharger Ligéyalma — App Sénégal",
    description: "Installez l'application directement en 1 clic sur Android ou iPhone.",
    images: ["https://ligeyalma.netlify.app/icons/icon-512.png?v=3"],
  },
};

export default function InstallerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
