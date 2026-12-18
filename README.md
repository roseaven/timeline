# Timeline

Appli web (et bientôt mobile) pour créer des **frises chronologiques** visuelles et faciles à modifier : une histoire vraie (rangée par date) ou inventée (dates libres, ordre choisi à la main).

## Outils
- Next.js + TypeScript + Tailwind
- Supabase (base **partagée** avec Brusa Watchlist : comptes communs, tables préfixées `timeline_`)
- Vercel (mise en ligne, plan gratuit)

## Lancer en local
1. Copier `.env.example` en `.env.local` et le remplir (mêmes valeurs Supabase que la Watchlist).
2. `npm install` puis `npm run dev`, et ouvrir http://localhost:3000

## Base de données
Le script `supabase/migrations/20261218100000_timeline_schema.sql` se colle dans Supabase > SQL Editor. Il est rejouable sans risque.
