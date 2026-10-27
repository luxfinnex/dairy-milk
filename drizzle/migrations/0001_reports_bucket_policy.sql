-- Allow signed-URL creation / reads for signed-in farm members on the private reports bucket
CREATE POLICY "reports bucket read by authenticated"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'reports');

CREATE POLICY "reports bucket insert by authenticated"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'reports');
