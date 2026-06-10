
-- Tighten profiles SELECT: users see own row; admins see all
DROP POLICY IF EXISTS "Profiles: viewable by authenticated" ON public.profiles;

CREATE POLICY "Profiles: users view own"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Profiles: admins view all"
ON public.profiles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Safe public view for cross-user display (id + full_name only)
CREATE OR REPLACE VIEW public.profiles_public
WITH (security_invoker = true) AS
SELECT id, full_name FROM public.profiles;

GRANT SELECT ON public.profiles_public TO authenticated;

-- Allow authenticated users to read names via the view by adding a policy
-- that exposes only the safe columns through SELECT on profiles when accessed
-- by the view. Since view uses security_invoker, callers need SELECT on profiles
-- rows. Add a narrow policy permitting SELECT of non-sensitive columns only is
-- not possible at row level; instead provide an RPC.
CREATE OR REPLACE FUNCTION public.get_profile_names(_ids uuid[])
RETURNS TABLE(id uuid, full_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, full_name FROM public.profiles WHERE id = ANY(_ids);
$$;

REVOKE ALL ON FUNCTION public.get_profile_names(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_profile_names(uuid[]) TO authenticated;
