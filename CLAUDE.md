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
- Page timeline : frise verticale (alternée gauche/droite sur ordinateur), « + » entre les événements, volet du bas pour créer / modifier / supprimer (avec confirmation), couleurs.
- Sécurité RLS : chacun ne voit que ses timelines.
- Code : `src/app/page.tsx` (accueil), `src/app/t/[id]/editeur.tsx` (frise), `src/lib/dates.ts` (tri, affichage et saisie des dates).

## v0.2 (2026-12-19) : dates souples + glisser-déposer
- Histoire vraie : précision au choix **Jour · Mois · Année · Siècle · Aucune**, case « vers » (approximative). La case « Avant J.-C. » a été retirée de l'écran le 19/12 à sa demande (« je m'en fiche ») ; la base et l'affichage gèrent toujours les années négatives. Colonnes `year` (négatif = av. J.-C. ; un siècle = sa 1re année : XVe → 1401, Ve av. J.-C. → -500), `month`, `day`, `date_precision`, `circa`. L'ancienne colonne `event_date` est conservée mais n'est plus utilisée (script `20261219100000_timeline_dates_souples.sql`).
- Tri : année, puis mois, puis jour (une date moins précise passe avant les plus précises de la même période), sans date à la fin.
- Histoire inventée : **glisser-déposer** avec la poignée ⠿ (@dnd-kit ; sur téléphone : appui court puis glisser). Un seul enregistrement : la position devient le milieu entre les deux nouveaux voisins. Pas de glisser en histoire vraie (la date décide).

## v0.3 (2026-12-19) : appli installable (PWA)
- Manifeste `src/app/manifest.ts` + icônes dans `public/` (192, 512, maskable, apple-touch-icon) et `src/app/icon.png` (onglet). Dessin dans `scripts/generer-icones.mjs` (sharp) : relancer `node scripts/generer-icones.mjs` si on change le dessin.
- iPhone : Safari → Partager → « Sur l'écran d'accueil ». Bande opaque derrière la barre d'état (layout).

## Idées pour la suite (NE PAS construire sans son accord)
- Zoom / frise horizontale.
- Images sur les événements (Supabase Storage).
- Partage d'une timeline (lien public en lecture, ou collaboration).
- Appli mobile native si besoin un jour.
- Export (image / PDF).
