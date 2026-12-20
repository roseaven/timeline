-- =====================================================================
-- Timeline — événements reliés
-- Un événement reste rangé dans SA timeline, mais peut aussi apparaître
-- dans d'autres timelines (ex. « Arrivée de Tapioca » dans Tapioca ET dans
-- Appartement Paris 13). Le modifier le modifie partout.
-- Retirer un lien ne supprime pas l'événement.
-- Script rejouable sans risque : il ne détruit aucune donnée.
-- =====================================================================

create table if not exists public.timeline_event_links (
  id          uuid primary key default gen_random_uuid(),
  timeline_id uuid not null references public.timeline_timelines (id) on delete cascade,
  event_id    uuid not null references public.timeline_events (id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position    double precision not null default 0, -- place dans une histoire inventée
  created_at  timestamptz not null default now(),
  unique (timeline_id, event_id)
);

create index if not exists timeline_event_links_event_idx on public.timeline_event_links (event_id);

alter table public.timeline_event_links enable row level security;

-- Chacun gère ses liens, uniquement entre SES timelines et SES événements.
drop policy if exists "timeline_event_links_owner" on public.timeline_event_links;
create policy "timeline_event_links_owner" on public.timeline_event_links
  for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.timeline_timelines t where t.id = timeline_id and t.owner_id = auth.uid())
    and exists (select 1 from public.timeline_events e where e.id = event_id and e.owner_id = auth.uid())
  );

-- Communauté : lecture des liens d'une timeline partagée.
drop policy if exists "timeline_event_links_partages" on public.timeline_event_links;
create policy "timeline_event_links_partages" on public.timeline_event_links
  for select to authenticated
  using (exists (select 1 from public.timeline_timelines t where t.id = timeline_id and t.shared));

grant select, insert, update, delete on public.timeline_event_links to authenticated;
