-- =====================================================================
-- Timeline — dates plus souples
-- Une date peut maintenant être : un jour, un mois, une année ou un siècle,
-- avant ou après J.-C., et « vers » (approximative).
-- Script rejouable sans risque : il ne détruit aucune donnée.
-- =====================================================================

alter table public.timeline_events
  add column if not exists year           integer,   -- négatif = avant J.-C. (-44 = 44 av. J.-C.)
  add column if not exists month          smallint check (month between 1 and 12),
  add column if not exists day            smallint check (day between 1 and 31),
  add column if not exists date_precision text check (date_precision in ('day', 'month', 'year', 'century')),
  add column if not exists circa          boolean not null default false;  -- « vers 1450 »

-- Reprise des dates déjà saisies (ancienne colonne event_date, conservée).
update public.timeline_events
set year = extract(year from event_date)::integer,
    month = extract(month from event_date)::smallint,
    day = extract(day from event_date)::smallint,
    date_precision = 'day'
where event_date is not null and year is null;

create index if not exists timeline_events_date_idx
  on public.timeline_events (timeline_id, year, month, day);
