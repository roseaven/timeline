-- =====================================================================
-- Timeline — administrateurs (accès au backoffice)
-- Personne ne peut se déclarer admin depuis l'appli : la table n'est
-- modifiable QUE depuis ce SQL Editor de Supabase.
-- Script rejouable sans risque.
-- =====================================================================

create table if not exists public.timeline_admins (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.timeline_admins enable row level security;

-- Chacun peut seulement savoir s'il est lui-même admin.
drop policy if exists "timeline_admins_moi" on public.timeline_admins;
create policy "timeline_admins_moi" on public.timeline_admins
  for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.timeline_admins to authenticated;

-- ⬇️ Remplace TON_EMAIL_ICI par l'adresse e-mail de ton compte (garde les apostrophes), puis Run.
insert into public.timeline_admins (user_id)
select id from auth.users where email = 'TON_EMAIL_ICI'
on conflict (user_id) do nothing;
