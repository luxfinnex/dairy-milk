CREATE TABLE public.report_deliveries (
  id uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in ('monthly','weekly')),
  period_start date not null,
  period_end date not null,
  channel text not null check (channel in ('email','whatsapp')),
  recipient text not null,
  status text not null default 'pending' check (status in ('pending','processing','sent','failed')),
  pdf_path text,
  attempt int not null default 0,
  last_error text,
  provider_message_id text,
  generated_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (report_type, period_start, channel, recipient)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.report_deliveries TO authenticated;
GRANT ALL ON public.report_deliveries TO service_role;

ALTER TABLE public.report_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reports viewable by authenticated"
  ON public.report_deliveries FOR SELECT TO authenticated USING (true);
CREATE POLICY "reports manageable by authenticated"
  ON public.report_deliveries FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE INDEX idx_report_deliveries_period ON public.report_deliveries (report_type, period_start);
CREATE INDEX idx_report_deliveries_status ON public.report_deliveries (status);

ALTER TABLE public.app_settings ADD COLUMN farm_name text NOT NULL DEFAULT 'Family Dairy';
ALTER TABLE public.app_settings ADD COLUMN farm_location text NOT NULL DEFAULT '';
GRANT SELECT, UPDATE ON public.app_settings TO authenticated;
