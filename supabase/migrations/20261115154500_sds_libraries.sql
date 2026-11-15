-- Jobsitech shared production DB (ueoqqioqfqarzubdqxhw).
-- This repo owns public.sds_libraries: external subcontractor SDS library
-- links shown on /sds above the jobsite PDF list.

CREATE TABLE IF NOT EXISTS public.sds_libraries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id),
  name text NOT NULL,
  company text,
  trade text,
  url text NOT NULL,
  poc_name text,
  poc_phone text,
  poc_email text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true
);

CREATE UNIQUE INDEX IF NOT EXISTS sds_libraries_project_url_uidx
  ON public.sds_libraries (project_id, url);

CREATE INDEX IF NOT EXISTS sds_libraries_active_project_idx
  ON public.sds_libraries (project_id, sort_order, name)
  WHERE active = true;

COMMENT ON TABLE public.sds_libraries IS
  'External subcontractor SDS libraries for pilotsafety.training. Owned by MonuCore-Tech/pilotsafety-training.';
COMMENT ON COLUMN public.sds_libraries.url IS
  'HTTPS URL of the subcontractor SDS library. Opens in a new tab from /sds.';
COMMENT ON COLUMN public.sds_libraries.poc_name IS
  'SDS point of contact name, shown on /sds with company and phone.';

ALTER TABLE public.sds_libraries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active SDS libraries for current project"
  ON public.sds_libraries;

CREATE POLICY "Public can read active SDS libraries for current project"
  ON public.sds_libraries
  FOR SELECT
  TO anon, authenticated
  USING (
    active = true
    AND project_id = 'aca2f684-b09f-4c6a-b884-acdfe77c9751'
  );

GRANT SELECT ON public.sds_libraries TO anon, authenticated;
GRANT ALL ON public.sds_libraries TO service_role;

-- Real Spatco fuel-system library for #1357 (not test data).
INSERT INTO public.sds_libraries (
  id, project_id, name, company, trade, url, sort_order, active
) VALUES (
  'c3a7e91b-4d2f-4b8a-9e16-7f0c5a2d1843',
  'aca2f684-b09f-4c6a-b884-acdfe77c9751',
  'SPATCO — Fuel Systems SDS Library',
  'SPATCO',
  'Fuel Systems',
  'https://spatco.sds.center/',
  10,
  true
)
ON CONFLICT (project_id, url) DO UPDATE
SET
  name = EXCLUDED.name,
  company = EXCLUDED.company,
  trade = EXCLUDED.trade,
  sort_order = EXCLUDED.sort_order,
  active = true;
