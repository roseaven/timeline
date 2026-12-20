-- =====================================================================
-- Timeline — images sur les événements
-- 1. Une table qui liste les images de chaque événement.
-- 2. Un espace de stockage PRIVÉ « timeline-images » (Supabase Storage, gratuit).
--    Chaque fichier est rangé dans un dossier au nom de son propriétaire :
--    <id du compte>/<id de la timeline>/<id de l'événement>/<fichier>.jpg
--    et seul ce compte peut le voir, l'ajouter ou le supprimer.
-- Script rejouable sans risque : il ne détruit aucune donnée.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Table des images
-- ---------------------------------------------------------------------
create table if not exists public.timeline_event_images (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.timeline_events(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path        text not null unique,      -- chemin du fichier dans le stockage
  position    double precision not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists timeline_event_images_event_idx on public.timeline_event_images (event_id, position);

alter table public.timeline_event_images enable row level security;

drop policy if exists "timeline_event_images_owner" on public.timeline_event_images;
create policy "timeline_event_images_owner" on public.timeline_event_images
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.timeline_events e
      where e.id = event_id and e.owner_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.timeline_event_images to authenticated;

-- ---------------------------------------------------------------------
-- 2. Espace de stockage privé (5 Mo max par fichier, images seulement)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('timeline-images', 'timeline-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "timeline_images_select" on storage.objects;
create policy "timeline_images_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'timeline-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "timeline_images_insert" on storage.objects;
create policy "timeline_images_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'timeline-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "timeline_images_delete" on storage.objects;
create policy "timeline_images_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'timeline-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
