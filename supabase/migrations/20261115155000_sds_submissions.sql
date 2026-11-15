-- Jobsitech shared production DB. This repo owns sds_submissions,
-- sds_submission_files, and the private Storage bucket "sds-pending".
-- Pending rows must never appear on public /sds.

ALTER TABLE public.sds_documents
  ADD COLUMN IF NOT EXISTS company text,
  ADD COLUMN IF NOT EXISTS poc_name text,
  ADD COLUMN IF NOT EXISTS poc_phone text,
  ADD COLUMN IF NOT EXISTS poc_email text;

COMMENT ON COLUMN public.sds_documents.poc_name IS
  'SDS point of contact name, shown on /sds with company and phone.';

CREATE TABLE IF NOT EXISTS public.sds_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id),
  company_name text NOT NULL,
  trade text,
  poc_name text NOT NULL,
  poc_phone text NOT NULL,
  poc_email text NOT NULL,
  library_url text,
  notes text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending', 'approved', 'rejected')),
  complete_token_hash text,
  ip_hash text,
  reviewed_at timestamptz,
  review_note text,
  approved_library_id uuid REFERENCES public.sds_libraries(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sds_submissions_project_status_idx
  ON public.sds_submissions (project_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS sds_submissions_ip_hash_created_idx
  ON public.sds_submissions (ip_hash, created_at DESC);

CREATE TABLE IF NOT EXISTS public.sds_submission_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.sds_submissions(id) ON DELETE CASCADE,
  product_name text,
  original_filename text NOT NULL,
  file_path text NOT NULL,
  file_size integer,
  published_document_id uuid REFERENCES public.sds_documents(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sds_submission_files_submission_idx
  ON public.sds_submission_files (submission_id);

COMMENT ON TABLE public.sds_submissions IS
  'Subcontractor SDS submissions awaiting Superintendent review. Owned by MonuCore-Tech/pilotsafety-training. Not publicly readable.';

ALTER TABLE public.sds_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sds_submission_files ENABLE ROW LEVEL SECURITY;

-- No public policies: anon/authenticated cannot read or write.
-- The site API uses the service role, which bypasses RLS.
REVOKE ALL ON public.sds_submissions FROM anon, authenticated;
REVOKE ALL ON public.sds_submission_files FROM anon, authenticated;
GRANT ALL ON public.sds_submissions TO service_role;
GRANT ALL ON public.sds_submission_files TO service_role;

-- Private bucket. No public SELECT/INSERT policies. Writes via service role
-- (signed upload URLs issued by the submit API, or direct service-role copy).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sds-pending',
  'sds-pending',
  false,
  20971520,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
