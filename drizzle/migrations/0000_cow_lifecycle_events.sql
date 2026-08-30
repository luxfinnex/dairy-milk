-- Extend existing cow archive system with pregnancy/lifecycle fields (additive only)
ALTER TABLE public.cows ADD COLUMN IF NOT EXISTS expected_calving_date date;
ALTER TABLE public.cows ADD COLUMN IF NOT EXISTS last_calving_date date;
ALTER TABLE public.cows ADD COLUMN IF NOT EXISTS restored_at date;

-- Lifecycle event log: one row per lifecycle event, never deleted
CREATE TABLE IF NOT EXISTS public.cow_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cow_id uuid NOT NULL REFERENCES public.cows(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  event_date date NOT NULL DEFAULT CURRENT_DATE,
  reason text,
  notes text,
  expected_calving_date date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cow_events_cow_id_idx ON public.cow_events (cow_id, event_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cow_events TO authenticated;
GRANT ALL ON public.cow_events TO service_role;

ALTER TABLE public.cow_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cow events viewable by authenticated" ON public.cow_events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "cow events admins manage" ON public.cow_events
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "block_deactivated_insert" ON public.cow_events
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (is_active_user());
CREATE POLICY "block_deactivated_update" ON public.cow_events
  AS RESTRICTIVE FOR UPDATE TO authenticated USING (is_active_user()) WITH CHECK (is_active_user());
CREATE POLICY "block_deactivated_delete" ON public.cow_events
  AS RESTRICTIVE FOR DELETE TO authenticated USING (is_active_user());

-- Backfill: seed a 'created' event for every existing cow and an 'archived' event for archived ones
INSERT INTO public.cow_events (cow_id, event_type, event_date, reason, notes)
SELECT c.id, 'created', c.created_at::date, NULL, NULL
FROM public.cows c
WHERE NOT EXISTS (SELECT 1 FROM public.cow_events e WHERE e.cow_id = c.id AND e.event_type = 'created');

INSERT INTO public.cow_events (cow_id, event_type, event_date, reason, notes)
SELECT c.id, 'archived', COALESCE(c.archived_at, c.created_at::date), c.archive_reason, c.archive_notes
FROM public.cows c
WHERE c.status <> 'active'
  AND NOT EXISTS (SELECT 1 FROM public.cow_events e WHERE e.cow_id = c.id AND e.event_type = 'archived');
