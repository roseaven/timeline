-- =====================================================================
-- Timeline — rattacher à « Ma vie » toutes les histoires vraies existantes
-- (demande d'Athena du 20/12 : rattachées par défaut).
-- ⚠️ À lancer UNE SEULE FOIS : le relancer plus tard re-rattacherait
-- les timelines décochées entre-temps.
-- La timeline « Ma vie » elle-même n'est jamais une branche.
-- =====================================================================
update public.timeline_timelines t
set attached_to_life = true
where t.kind = 'real'
  and t.attached_to_life = false
  and not exists (
    select 1 from public.timeline_profiles p where p.life_timeline_id = t.id
  );
