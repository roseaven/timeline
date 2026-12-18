-- =====================================================================
-- Timeline — structure de la base (MVP)
-- Base Supabase PARTAGÉE avec d'autres applis (ex. : Brusa Watchlist).
-- Règle commune : comptes communs (auth.users), mais toutes les tables,
-- fonctions et déclencheurs de cette appli commencent par timeline_
-- et ne dépendent d'AUCUNE table d'une autre appli.
-- Script rejouable sans risque : il ne détruit aucune donnée.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Les timelines
-- ---------------------------------------------------------------------
create table if not exists public.timeline_timelines (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text,
  -- real = histoire vraie (classée par date) ; fiction = ordre libre
  kind         text not null default 'real' check (kind in ('real', 'fiction')),
  color        text not null default 'violet',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists timeline_timelines_owner_idx on public.timeline_timelines (owner_id);

-- ---------------------------------------------------------------------
-- 2. Les événements d'une timeline
-- ---------------------------------------------------------------------
create table if not exists public.timeline_events (
  id           uuid primary key default gen_random_uuid(),
  timeline_id  uuid not null references public.timeline_timelines(id) on delete cascade,
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text,
  event_date   date,          -- date exacte (facultative)
  date_label   text,          -- date libre affichée : « Été 1969 », « An 302 de l'Empire »…
  position     double precision not null default 0,  -- ordre manuel (fiction / sans date)
  color        text,          -- vide = couleur de la timeline
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists timeline_events_timeline_idx on public.timeline_events (timeline_id, position);

-- ---------------------------------------------------------------------
-- 3. Mise à jour automatique de updated_at
-- ---------------------------------------------------------------------
create or replace function public.timeline_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists timeline_timelines_touch on public.timeline_timelines;
create trigger timeline_timelines_touch before update on public.timeline_timelines
  for each row execute function public.timeline_touch_updated_at();

drop trigger if exists timeline_events_touch on public.timeline_events;
create trigger timeline_events_touch before update on public.timeline_events
  for each row execute function public.timeline_touch_updated_at();

-- ---------------------------------------------------------------------
-- 4. Sécurité (RLS) : chacun ne voit et ne modifie que SES timelines
-- ---------------------------------------------------------------------
alter table public.timeline_timelines enable row level security;
alter table public.timeline_events    enable row level security;

drop policy if exists "timeline_timelines_owner" on public.timeline_timelines;
create policy "timeline_timelines_owner" on public.timeline_timelines
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "timeline_events_owner" on public.timeline_events;
create policy "timeline_events_owner" on public.timeline_events
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.timeline_timelines t
      where t.id = timeline_id and t.owner_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.timeline_timelines to authenticated;
grant select, insert, update, delete on public.timeline_events    to authenticated;
