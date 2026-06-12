
-- CUSTOMERS
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  notes text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT ALL ON public.customers TO service_role;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "customers viewable by authenticated" ON public.customers FOR SELECT TO authenticated USING (true);
CREATE POLICY "customers admins manage" ON public.customers FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- SALES
CREATE TABLE public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  sale_date date NOT NULL DEFAULT CURRENT_DATE,
  litres numeric NOT NULL CHECK (litres > 0),
  price_per_litre numeric NOT NULL CHECK (price_per_litre >= 0),
  total_amount numeric GENERATED ALWAYS AS (litres * price_per_litre) STORED,
  notes text,
  entered_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales TO authenticated;
GRANT ALL ON public.sales TO service_role;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sales viewable by authenticated" ON public.sales FOR SELECT TO authenticated USING (true);
CREATE POLICY "sales insert by self" ON public.sales FOR INSERT TO authenticated WITH CHECK (auth.uid() = entered_by);
CREATE POLICY "sales update own or admin" ON public.sales FOR UPDATE TO authenticated USING (auth.uid() = entered_by OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sales delete admin" ON public.sales FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- FAMILY CONSUMPTION
CREATE TABLE public.family_consumption (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consumption_date date NOT NULL DEFAULT CURRENT_DATE,
  litres numeric NOT NULL CHECK (litres > 0),
  notes text,
  entered_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.family_consumption TO authenticated;
GRANT ALL ON public.family_consumption TO service_role;
ALTER TABLE public.family_consumption ENABLE ROW LEVEL SECURITY;
CREATE POLICY "family viewable by authenticated" ON public.family_consumption FOR SELECT TO authenticated USING (true);
CREATE POLICY "family insert by self" ON public.family_consumption FOR INSERT TO authenticated WITH CHECK (auth.uid() = entered_by);
CREATE POLICY "family update own or admin" ON public.family_consumption FOR UPDATE TO authenticated USING (auth.uid() = entered_by OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "family delete own or admin" ON public.family_consumption FOR DELETE TO authenticated USING (auth.uid() = entered_by OR public.has_role(auth.uid(), 'admin'));

-- APP SETTINGS (single row)
CREATE TABLE public.app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  milk_price_per_litre numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.app_settings TO authenticated;
GRANT UPDATE, INSERT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "settings viewable by authenticated" ON public.app_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "settings admin update" ON public.app_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "settings admin insert" ON public.app_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.app_settings (id, milk_price_per_litre) VALUES (true, 0) ON CONFLICT (id) DO NOTHING;
