
-- Function to check if current user is active
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT status = 'active' FROM public.profiles WHERE id = auth.uid()),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_active_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO authenticated, service_role;

-- Restrictive policies: block all mutations for deactivated users
DO $$
DECLARE
  t text;
  tables text[] := ARRAY['milk_records','sales','family_consumption','customers','cows','app_settings','user_roles','profiles'];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "block_deactivated_insert" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "block_deactivated_update" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "block_deactivated_delete" ON public.%I', t);
    EXECUTE format('CREATE POLICY "block_deactivated_insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_active_user())', t);
    EXECUTE format('CREATE POLICY "block_deactivated_update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_active_user()) WITH CHECK (public.is_active_user())', t);
    EXECUTE format('CREATE POLICY "block_deactivated_delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_active_user())', t);
  END LOOP;
END $$;
