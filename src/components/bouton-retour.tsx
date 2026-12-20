"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

// Nombre de pages vues dans l'appli depuis son ouverture (mis à jour par la barre du bas).
// S'il y a une page précédente dans l'appli, « Retour » y revient (avec son état : vue,
// onglet « Inventées »…) ; sinon (lien ouvert directement), on va vers `secours`.
export function BoutonRetour({ secours, children }: { secours: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Link
      href={secours}
      onClick={(e) => {
        if (((window as { __pagesTimeline?: number }).__pagesTimeline ?? 0) > 1) {
          e.preventDefault();
          router.back();
        }
      }}
      className="self-start text-sm text-slate-400"
    >
      ← {children}
    </Link>
  );
}
