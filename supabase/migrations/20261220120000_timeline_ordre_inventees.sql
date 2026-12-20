-- =====================================================================
-- Timeline — ordre des histoires inventées sur la « fausse ligne de vie »
-- Vide = rangée par date de création. Script rejouable sans risque.
-- =====================================================================
alter table public.timeline_timelines
  add column if not exists fiction_position double precision;
