import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { BarreNav } from "@/components/barre-nav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Timeline",
  description: "Raconte une histoire, vraie ou inventée, sous forme de frise chronologique.",
  // Appli privée pour l'instant : on demande aux moteurs de recherche de ne pas l'indexer.
  robots: { index: false, follow: false },
  // Installée sur l'écran d'accueil : nom court, plein écran, icône.
  appleWebApp: { capable: true, title: "Timeline", statusBarStyle: "black-translucent" },
  icons: {
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c0a1d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col pt-[env(safe-area-inset-top)] pb-[calc(4rem+env(safe-area-inset-bottom))]">
        {/* Derrière l'heure / la batterie (appli installée) : le contenu ne passe pas dessous. */}
        <div aria-hidden className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-[var(--background)]" />
        {children}
        <Suspense>
          <BarreNav />
        </Suspense>
      </body>
    </html>
  );
}
