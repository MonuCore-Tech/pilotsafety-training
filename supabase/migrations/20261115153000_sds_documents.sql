-- Jobsitech shared production DB (ueoqqioqfqarzubdqxhw).
-- This repo owns public.sds_documents and the Storage bucket "sds".
-- Do not seed rows. The public /sds page starts empty until a PDF is added.

CREATE TABLE IF NOT EXISTS public.sds_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id),
  product_name text NOT NULL,
  manufacturer text,
  trade text,
  hazard_notes text,
  file_path text NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS sds_documents_project_id_idx
  ON public.sds_documents (project_id);

CREATE INDEX IF NOT EXISTS sds_documents_active_project_idx
  ON public.sds_documents (project_id)
  WHERE active = true;

CREATE INDEX IF NOT EXISTS sds_documents_product_name_idx
  ON public.sds_documents (product_name);

COMMENT ON TABLE public.sds_documents IS
  'Jobsite Safety Data Sheets for pilotsafety.training. Owned by MonuCore-Tech/pilotsafety-training.';
COMMENT ON COLUMN public.sds_documents.trade IS
  'Subcontractor, trade, or company that uses the product.';
COMMENT ON COLUMN public.sds_documents.hazard_notes IS
  'Optional short hazard notes shown on the public list.';
COMMENT ON COLUMN public.sds_documents.file_path IS
  'Object path inside the public "sds" Storage bucket.';

ALTER TABLE public.sds_documents ENABLE ROW LEVEL SECURITY;

-- Current project is Pilot #1357 Plant City. Keep in sync with
-- lib/project.ts PILOT_PROJECT_ID (aca2f684-b09f-4c6a-b884-acdfe77c9751).
DROP POLICY IF EXISTS "Public can read active SDS for current project"
  ON public.sds_documents;

CREATE POLICY "Public can read active SDS for current project"
  ON public.sds_documents
  FOR SELECT
  TO anon, authenticated
  USING (
    active = true
    AND project_id = 'aca2f684-b09f-4c6a-b884-acdfe77c9751'
  );

GRANT SELECT ON public.sds_documents TO anon, authenticated;
GRANT ALL ON public.sds_documents TO service_role;

-- Public read-only bucket. Writes go through the service role, which
-- bypasses Storage RLS, so there is no public INSERT/UPDATE/DELETE policy.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sds',
  'sds',
  true,
  20971520,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can read SDS PDFs" ON storage.objects;

CREATE POLICY "Public can read SDS PDFs"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'sds');
