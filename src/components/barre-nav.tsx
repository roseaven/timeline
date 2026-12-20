"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Menu fixe en bas de l'écran (pensé d'abord pour le téléphone).
const ONGLETS = [
  { href: "/", nom: "Ma timeline", icone: "🕰️", actif: (c: string) => c === "/" || c.startsWith("/t/") },
  { href: "/communaute", nom: "Communauté", icone: "👥", actif: (c: string) => c.startsWith("/communaute") },
  { href: "/profil", nom: "Profil", icone: "👤", actif: (c: string) => c.startsWith("/profil") || c.startsWith("/admin") },
];

export function BarreNav() {
  const chemin = usePathname();
  // Compte les pages vues dans l'appli (sert au bouton « Retour »). Seul le chemin compte :
  // le changement d'onglet « Inventées » remplace l'adresse sans créer de page d'historique.
  useEffect(() => {
    const w = window as { __pagesTimeline?: number };
    w.__pagesTimeline = (w.__pagesTimeline ?? 0) + 1;
  }, [chemin]);

  if (chemin.startsWith("/connexion") || chemin.startsWith("/auth")) return null;

  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-800 bg-[var(--background)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-lg">
        {ONGLETS.map((o) => {
          const actif = o.actif(chemin);
          return (
            <li key={o.href} className="flex-1">
              <Link
                href={o.href}
                aria-current={actif ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs ${
                  actif ? "font-semibold text-violet-300" : "text-slate-400"
                }`}
              >
                <span aria-hidden className={`text-xl ${actif ? "" : "opacity-70 grayscale"}`}>
                  {o.icone}
                </span>
                {o.nom}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
