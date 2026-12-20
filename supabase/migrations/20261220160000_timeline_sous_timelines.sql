-- =====================================================================
-- Timeline — sous-timelines
-- Une timeline peut partir d'un événement d'une autre timeline (son « parent »).
-- Si l'événement parent est supprimé, la sous-timeline reste (le lien est simplement effacé).
-- Script rejouable sans risque.
-- =====================================================================
alter table public.timeline_timelines
  add column if not exists parent_event_id uuid
  references public.timeline_events (id) on delete set null;

create index if not exists timeline_timelines_parent_event_idx
  on public.timeline_timelines (parent_event_id);
