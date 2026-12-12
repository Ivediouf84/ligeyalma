import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Script from "next/script";
import { Plus_Jakarta_Sans } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AuthProvider } from "@/components/AuthContext";
import { AppShell } from "@/components/AppShell";
import { InstallAppGate } from "@/components/InstallAppGate";
import { AppSplash } from "@/components/AppSplash";
import { verifyToken } from "@/lib/auth";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const viewport: Viewport = {
  themeColor: "#16a34a",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Ligéyalma — Connecter • Trouver • Réussir | Tous les métiers au Sénégal",
  description:
    "Trouvez un prestataire, un artisan ou un client autour de vous sur la carte interactive du Sénégal. Choisissez votre rayon en km et contactez en direct.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/icons/icon-192.png?v=3", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "Ligéyalma",
    statusBarStyle: "black-translucent",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Fast cryptographic cookie verification (0.05ms, zero DB hit):
  // establishes an immediate server-side barrier between connected vs guest users at t=0ms!
  let initialAuthenticated = false;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("ligeyalma_session")?.value;
    if (token && verifyToken(token)) {
      initialAuthenticated = true;
    }
  } catch {
    initialAuthenticated = false;
  }

  return (
    <html lang="fr" className={plusJakarta.variable}>
      <body className="font-sans antialiased">
        <Script id="ligeyalma-pwa-capture" strategy="beforeInteractive">
          {`
            window.__ligeyalmaInstallPrompt = null;
            window.addEventListener('beforeinstallprompt', function(e) {
              e.preventDefault();
              window.__ligeyalmaInstallPrompt = e;
              window.dispatchEvent(new Event('ligeyalma-install-ready'));
            });
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function(){});
              });
            }
          `}
        </Script>
        <AuthProvider initialAuthenticated={initialAuthenticated}>
          <AppSplash />
          <InstallAppGate />
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
