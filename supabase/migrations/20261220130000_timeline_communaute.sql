-- =====================================================================
-- Timeline — Communauté
-- Les autres utilisateurs voient : le NOM de chacun (s'il en a choisi un)
-- et, en LECTURE SEULE, uniquement les timelines cochées « Partager avec la communauté »
-- (avec leurs événements et leurs images). Rien d'autre.
-- Script rejouable sans risque : il ne détruit aucune donnée.
-- =====================================================================

alter table public.timeline_timelines
  add column if not exists shared boolean not null default false;

-- 1. Noms visibles par les utilisateurs connectés
drop policy if exists "timeline_profiles_communaute" on public.timeline_profiles;
create policy "timeline_profiles_communaute" on public.timeline_profiles
  for select to authenticated
  using (display_name is not null);

-- 2. Timelines partagées : lecture seule
drop policy if exists "timeline_timelines_partagees" on public.timeline_timelines;
create policy "timeline_timelines_partagees" on public.timeline_timelines
  for select to authenticated
  using (shared);

-- 3. Leurs événements : lecture seule
drop policy if exists "timeline_events_partages" on public.timeline_events;
create policy "timeline_events_partages" on public.timeline_events
  for select to authenticated
  using (exists (select 1 from public.timeline_timelines t where t.id = timeline_id and t.shared));

-- 4. Leurs images : lecture seule (ligne + fichier)
drop policy if exists "timeline_event_images_partagees" on public.timeline_event_images;
create policy "timeline_event_images_partagees" on public.timeline_event_images
  for select to authenticated
  using (exists (
    select 1 from public.timeline_events e
    join public.timeline_timelines t on t.id = e.timeline_id
    where e.id = event_id and t.shared
  ));

-- Le 2e dossier du chemin d'un fichier est l'id de sa timeline : <compte>/<timeline>/<événement>/<fichier>
drop policy if exists "timeline_images_select_partagees" on storage.objects;
create policy "timeline_images_select_partagees" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'timeline-images'
    and exists (
      select 1 from public.timeline_timelines t
      where t.id::text = (storage.foldername(name))[2] and t.shared
    )
  );
