ALTER TABLE public.milk_records ADD COLUMN IF NOT EXISTS midday_milk numeric NOT NULL DEFAULT 0;
ALTER TABLE public.milk_records DROP COLUMN IF EXISTS total_milk;
ALTER TABLE public.milk_records ADD COLUMN total_milk numeric GENERATED ALWAYS AS (morning_milk + midday_milk + evening_milk) STORED;

ALTER TABLE public.cows
  ADD COLUMN IF NOT EXISTS archive_reason text,
  ADD COLUMN IF NOT EXISTS archived_at date,
  ADD COLUMN IF NOT EXISTS sale_price numeric,
  ADD COLUMN IF NOT EXISTS buyer_name text,
  ADD COLUMN IF NOT EXISTS cause text,
  ADD COLUMN IF NOT EXISTS archive_notes text;

ALTER TABLE public.cows DROP CONSTRAINT IF EXISTS cows_archive_reason_check;
ALTER TABLE public.cows ADD CONSTRAINT cows_archive_reason_check CHECK (archive_reason IS NULL OR archive_reason IN ('sold','died'));