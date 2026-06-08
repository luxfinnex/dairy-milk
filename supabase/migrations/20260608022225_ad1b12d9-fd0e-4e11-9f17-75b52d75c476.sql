
-- Roles enum and user_roles
CREATE TYPE public.app_role AS ENUM ('admin', 'member');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone_number TEXT,
  email TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- Profiles policies
CREATE POLICY "Profiles: viewable by authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Profiles: users update own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Profiles: admins update any" ON public.profiles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Profiles: users insert own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- user_roles policies
CREATE POLICY "Roles: user sees own" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Roles: admins manage" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Cows
CREATE TABLE public.cows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cows TO authenticated;
GRANT ALL ON public.cows TO service_role;
ALTER TABLE public.cows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Cows: viewable by authenticated" ON public.cows FOR SELECT TO authenticated USING (true);
CREATE POLICY "Cows: admins manage" ON public.cows FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Milk records
CREATE TABLE public.milk_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cow_id UUID NOT NULL REFERENCES public.cows(id) ON DELETE RESTRICT,
  record_date DATE NOT NULL,
  morning_milk NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (morning_milk >= 0),
  evening_milk NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (evening_milk >= 0),
  total_milk NUMERIC(9,2) GENERATED ALWAYS AS (morning_milk + evening_milk) STORED,
  entered_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cow_id, record_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.milk_records TO authenticated;
GRANT ALL ON public.milk_records TO service_role;
ALTER TABLE public.milk_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Milk: viewable by authenticated" ON public.milk_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "Milk: insert by authenticated as self" ON public.milk_records FOR INSERT TO authenticated WITH CHECK (auth.uid() = entered_by);
CREATE POLICY "Milk: update own or admin" ON public.milk_records FOR UPDATE TO authenticated USING (auth.uid() = entered_by OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Milk: delete admin only" ON public.milk_records FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX milk_records_date_idx ON public.milk_records (record_date DESC);
CREATE INDEX milk_records_cow_idx ON public.milk_records (cow_id);

-- Trigger: create profile + assign role on signup (first user => admin, else member)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_first BOOLEAN;
BEGIN
  INSERT INTO public.profiles (id, full_name, phone_number, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone_number', ''),
    NEW.email
  );

  SELECT NOT EXISTS (SELECT 1 FROM public.user_roles) INTO is_first;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, CASE WHEN is_first THEN 'admin'::app_role ELSE 'member'::app_role END);

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Seed cows
INSERT INTO public.cows (name) VALUES ('Ondicho'),('Kapkatet'),('Sameta'),('Kadogo-Nakuru'),('Mzungu')
ON CONFLICT (name) DO NOTHING;
