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

## v0.4 (2026-12-20) : images sur les événements
- Jusqu'à 6 images par événement (`MAX_IMAGES_PAR_EVENEMENT`). Table `timeline_event_images` + espace de stockage **privé** `timeline-images` (Supabase Storage, gratuit jusqu'à 1 Go, partagé avec la Watchlist). Chemin : `<compte>/<timeline>/<événement>/<uuid>.jpg` ; les règles du stockage n'autorisent que le dossier du compte (script `20261220100000_timeline_images.sql`).
- Les photos sont **réduites et compressées dans le navigateur** (1600 px max, JPEG 82 %, environ 200 à 400 Ko) avant l'envoi : `src/lib/images.ts`.
- Affichage par liens temporaires (24 h) créés côté serveur au chargement de la page. Sur la frise : 1re image en grand + badge « +N » ; la toucher ouvre la visionneuse (précédente / suivante).
- Dans le volet : vignettes, ✕ pour retirer, « Ajouter des images ». **Brouillon** : rien n'est envoyé ni effacé avant « Enregistrer ». Supprimer un événement ou une timeline efface aussi ses fichiers.

## v0.5 (2026-12-20) : page profil « Ma vie » (branches)
- Table `timeline_profiles` (nom affiché, `life_timeline_id`) + colonne `timeline_timelines.attached_to_life` (script `20261220110000_timeline_profil.sql`).
- (Depuis v0.6 la frise est dans « Ma timeline » > Graphique.) Grande frise **proportionnelle au temps** (zoom − / +). Les timelines vraies cochées « Rattacher à ma vie » (case dans le volet de la timeline) partent de la ligne de vie en **branches** (style GitKraken), du 1er au dernier événement daté. Couloirs calculés dans `src/lib/vie.ts`.
- L'étiquette de chaque branche est en `position: sticky` dans un bloc aussi haut que la branche : elle reste collée sous la barre du haut tant que la branche est à l'écran (empilées par couloir). **Ne pas mettre d'`overflow` sur un parent**, sinon le sticky ne marche plus.
- Les histoires inventées ne peuvent pas être des branches (pas de vraies dates).

## v0.6 (2026-12-20) : version mobile, menu du bas
- **Priorité au mobile.** Menu fixe en bas (`src/components/barre-nav.tsx`) : **Ma timeline** (`/`) · **Communauté** (`/communaute`) · **Profil** (`/profil`).
- Ma timeline : bascule **Liste** (histoires vraies / inventées) ↔ **Graphique** (`/`, vue par défaut sur « Ma vie » depuis le 20/12 ; liste sur `/?vue=liste`). Graphique = `src/app/vue-graphique.tsx` : « Ma vie » (ligne de vie + branches) et, en **glissant le doigt vers la gauche** (ou onglet « Inventées », `/?frise=inventees`), la **fausse ligne de vie** (pointillés) d'où partent les histoires inventées, une après l'autre, longueur selon le nombre d'événements. Ordre = `timeline_timelines.fiction_position` (vide = date de création), modifiable par glisser-déposer dans le volet « ↕ Ordre » (script `20261220120000_timeline_ordre_inventees.sql`).
- Bouton rond « + » (Nouvelle timeline) à côté du titre « Ma timeline » → page `/nouvelle`.
- Composant générique `src/components/frise-branches.tsx` (ligne principale + branches + étiquettes collantes) ; données chargées par `src/lib/donnees-frise.ts`.
- Profil : nom, choix de la timeline « Ma vie », déconnexion, lien Backoffice (admin).

## v0.7 (2026-12-20) : Communauté
- **Choix d'Athena** : les autres voient le **nom** (s'il est choisi dans Profil) et **seulement les timelines cochées « 👥 Partager avec la communauté »** (case dans le volet de la timeline), en **lecture seule**, avec événements et images. Colonne `timeline_timelines.shared` + politiques RLS de lecture (profils avec nom, timelines/événements/images partagés, fichiers du stockage dont le 2e dossier est une timeline partagée) : script `20261220130000_timeline_communaute.sql`.
- ⚠️ Conséquence : une requête sans filtre peut maintenant renvoyer des lignes des autres. **Toujours filtrer « mes » données** avec `monId()` (`src/lib/supabase/server.ts`) : `.eq("owner_id", moi)` / `.eq("user_id", moi)`.
- Pages : `/communaute` (liste des noms + nombre de timelines partagées), `/communaute/[id]` (ses timelines partagées). `/t/[id]` d'une autre personne = **lecture seule** (`lectureSeule` dans l'éditeur : pas de « + », pas de volet, pas de glisser).

## Rattachement par défaut (2026-12-20)
- Demande d'Athena : **toute histoire vraie est rattachée à « Ma vie » par défaut**. À la création, case « Rattacher à ma timeline principale (Ma vie) » cochée (décochable). Les timelines vraies existantes ont été rattachées par le script **à usage unique** `20261220140000_timeline_rattachement_defaut.sql` (ne pas le relancer).

## v0.8 (2026-12-20) : backoffice admin
- Table `timeline_admins` (lecture de sa propre ligne seulement ; **modifiable uniquement depuis le SQL Editor**, jamais depuis l'appli) : script `20261220150000_timeline_admins.sql` (remplacer `TON_EMAIL_ICI` avant Run ; ne jamais committer l'e-mail).
- `/admin` : liste de **tous les comptes** du projet Supabase (communs avec la Watchlist) avec nom Timeline, badge « utilise Timeline », dernière connexion ; **inviter** par e-mail → `auth.admin.generateLink({type:"invite"})` → lien à usage unique `/auth/confirm?...&next=/bienvenue` affiché pour qu'elle l'envoie elle-même (aucun e-mail automatique). Si la personne a déjà un compte (Watchlist) : message « elle peut se connecter directement ».
- `/bienvenue` : l'invité choisit son nom + mot de passe.
- Clé secrète : `SUPABASE_SECRET_KEY` (variable Vercel, serveur uniquement, `src/lib/supabase/admin.ts`) ; chaque action admin vérifie `estAdmin()` avant de l'utiliser.
- **Pas de suppression de compte** dans le backoffice : un compte supprimé disparaîtrait aussi de la Watchlist.

## Bouton « Retour » (2026-12-20)
- Demande d'Athena : un retour ramène **à l'écran d'où l'on vient**. `src/components/bouton-retour.tsx` fait `router.back()` s'il y a une page précédente dans l'appli (compteur `window.__pagesTimeline` tenu par la barre du bas, sur les changements de chemin), sinon va vers une adresse de secours. Création d'une timeline et suppression : redirection en **replace** pour ne pas laisser le formulaire / la timeline supprimée dans l'historique.

## Onglet « Autres » + liste en dossiers (2026-12-20)
- Graphique : 3 onglets **Ma vie · Autres · Inventées** (glisser le doigt passe de l'un à l'autre dans cet ordre ; `/?frise=autres`). « Autres » = les timelines vraies **non rattachées** à Ma vie (toutes si aucune « Ma vie » n'est choisie), en branches sur une ligne grise en pointillés ; celles sans date sont listées dessous. Données : `autres` dans `chargerFrise`.
- Liste : bascule **Timelines réelles / Inventées** (`/?vue=liste` et `/?vue=liste&type=inventees`). Réelles = arbre façon explorateur : dossier 🌳 (titre de Ma vie, cliquable) avec ses timelines rattachées, puis dossier 📁 Autres. Inventées = dossier ✨ à part. Dossiers repliables (`<details>`), composant `Dossier` dans `src/app/page.tsx`.

## Sous-timelines + appui long (2026-12-20)
- Colonne `timeline_timelines.parent_event_id` (→ `timeline_events`, `on delete set null` : supprimer l'événement parent rend la sous-timeline indépendante) : script `20261220160000_timeline_sous_timelines.sql`.
- ⚠️ Depuis cette colonne, il y a **deux liens** entre timelines et événements : un embed PostgREST doit nommer le lien, ex. `timeline_events!timeline_events_timeline_id_fkey(count)`.
- Création (`/nouvelle`) : liste « Sous-timeline d'un événement ? » (mes événements groupés par timeline) ; `/nouvelle?parent=<id>` le présélectionne. `creerTimeline` vérifie que l'événement m'appartient.
- Frise (`/t/[id]`) : **clic simple** sur un événement = ouvre sa sous-timeline (menu s'il y en a plusieurs), sinon rien. Puce « ↳ titre › » sur la carte. **Appui long** (500 ms, `useAppuiLong`) ou clic droit = menu : Accéder à la timeline « événement » (ou « ＋ Créer une sous-timeline »), Consulter (fiche : date, description, images, sous-timelines), Éditer, Supprimer (confirmation). Lecture seule : Accéder + Consulter. La poignée ⠿ ne déclenche pas l'appui long. Après l'appui long, `preventDefault` sur `touchend` pour éviter le clic fantôme.
- En haut d'une sous-timeline : lien « ↖ Sous-timeline de Parent › Événement ».
- Ma timeline : bascule **Graphique avant Liste**.

## Événements reliés (2026-12-20)
- Demande d'Athena : un même événement dans plusieurs timelines (ex. « Arrivée de Tapioca à la maison » rangé dans Tapioca, aussi visible dans Appartement Paris 13). Table `timeline_event_links` (`timeline_id`, `event_id`, `position` pour une histoire inventée), RLS : liens seulement entre MES timelines et MES événements ; lecture si la timeline est partagée (script `20261220170000_timeline_evenements_relies.sql`).
- L'événement reste rangé dans sa timeline d'origine (`timeline_id`) : le modifier le modifie partout ; ses images restent dans le dossier de sa timeline d'origine. Supprimer l'événement d'origine le retire partout (cascade).
- Frise : type `EvAff` (= événement + `lien`). Carte : « 🔗 Relié depuis « X » » ou « 🔗 aussi dans « Y » ». Appui long : « Relier à une autre timeline » (nouvelle timeline qui démarre avec l'événement, ou existante), « Voir dans « origine » », et pour un événement relié « Retirer de cette timeline » (supprime seulement le lien). Volet « Nouvel événement » : bouton « 🔗 Plutôt relier un événement qui existe déjà » (`VoletChoisirRelie`).
- Les frises Ma vie / Autres et les compteurs d'événements ne tiennent pas compte des liens.
- 20/12 (suite) : dans le volet de création / modification d'un événement, section **« 🔗 Apparaît aussi dans »** (puces à cocher, mes autres timelines) → crée / retire les liens (`enregistrerAussiDans`). Une **sous-timeline démarre avec son événement parent** (lien créé par `creerTimeline`) ; dans la sous-timeline, toucher cet événement ne rouvre pas la même page (`sousDe` exclut la timeline affichée).

## Idées pour la suite (NE PAS construire sans son accord)
- Zoom / frise horizontale.
- Partage d'une timeline (lien public en lecture, ou collaboration).
- Appli mobile native si besoin un jour.
- Export (image / PDF).
