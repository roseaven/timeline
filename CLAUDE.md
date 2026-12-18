@AGENTS.md

# Timeline — mémo pour Claude

> À relire au début de chaque session.

## Avec qui je travaille
- L'utilisatrice débute en développement : expliquer **simplement, en français**, sans jargon (ou en l'expliquant).
- Étapes courtes. Action à faire sur un site (Supabase, Vercel, GitHub…) : donner **les clics exacts, un par un**.
- **Secrets** : jamais dans le code ni dans GitHub (`.env.local` est exclu de Git). Ne jamais lui demander de coller une clé dans la conversation.
- Aucune option payante. Demander avant d'installer quoi que ce soit sur son Mac.

## Le projet
Créer des timelines de façon visuelle et facile à modifier, pour raconter dans l'ordre chronologique un événement ou une histoire, **réelle ou fictive**. Mobile first (téléphone d'abord, puis ordinateur). On commence par un **MVP** et on grandit petit à petit.

## Base Supabase partagée (règle importante)
- Même projet Supabase que **Brusa Watchlist** (pour rester gratuit).
- Comptes communs (`auth.users`), mais **toutes les tables / fonctions / déclencheurs de cette appli commencent par `timeline_`**, sans aucun lien vers les tables `watchlist_` (pour pouvoir séparer un jour).
- Inscriptions libres désactivées dans ce projet Supabase : on se connecte avec un compte existant (e-mail + mot de passe ou Google).
- Scripts SQL dans `supabase/migrations/`, toujours **rejouables sans risque**, à coller dans Supabase > SQL Editor.

## MVP (v0.1)
- Connexion (e-mail + mot de passe, Google), déconnexion.
- Accueil : mes timelines + créer une timeline (vraie ou inventée).
- Page timeline : frise verticale (alternée gauche/droite sur ordinateur), « + » entre les événements, volet du bas pour créer / modifier / supprimer (avec confirmation), couleurs, flèches ↑↓ en mode fiction.
- Sécurité RLS : chacun ne voit que ses timelines.
- Code : `src/app/page.tsx` (accueil), `src/app/t/[id]/editeur.tsx` (frise), `src/lib/dates.ts` (tri et affichage des dates).

## Idées pour la suite (NE PAS construire sans son accord)
- Dates plus souples : année seule, siècles, avant J.-C.
- Glisser-déposer pour réordonner, zoom / frise horizontale.
- Images sur les événements (Supabase Storage).
- Partage d'une timeline (lien public en lecture, ou collaboration).
- Appli installable sur l'écran d'accueil (icônes PWA), puis appli mobile native si besoin.
- Export (image / PDF).
