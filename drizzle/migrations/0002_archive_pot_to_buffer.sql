CREATE OR REPLACE FUNCTION public.archive_pot_to_buffer(_pot uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM archive_pot(_pot, NULL);
END $$;
REVOKE EXECUTE ON FUNCTION public.archive_pot_to_buffer(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.archive_pot_to_buffer(uuid) TO authenticated;