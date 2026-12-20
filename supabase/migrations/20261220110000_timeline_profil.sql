-- =====================================================================
-- Timeline — profil et frise « Ma vie »
-- 1. Un profil par compte : nom affiché + quelle timeline est « Ma vie ».
-- 2. Une case par timeline : « rattachée à ma vie » (elle devient une branche).
-- Script rejouable sans risque : il ne détruit aucune donnée.
-- =====================================================================

create table if not exists public.timeline_profiles (
  user_id           uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name      text check (char_length(display_name) <= 80),
  life_timeline_id  uuid references public.timeline_timelines(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

drop trigger if exists timeline_profiles_touch on public.timeline_profiles;
create trigger timeline_profiles_touch before update on public.timeline_profiles
  for each row execute function public.timeline_touch_updated_at();

alter table public.timeline_profiles enable row level security;

drop policy if exists "timeline_profiles_owner" on public.timeline_profiles;
create policy "timeline_profiles_owner" on public.timeline_profiles
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      life_timeline_id is null
      or exists (
        select 1 from public.timeline_timelines t
        where t.id = life_timeline_id and t.owner_id = (select auth.uid())
      )
    )
  );

grant select, insert, update, delete on public.timeline_profiles to authenticated;

-- Branche de « Ma vie »
alter table public.timeline_timelines
  add column if not exists attached_to_life boolean not null default false;
