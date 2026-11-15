-- Allow auto-published submission log rows. New /sds/submit entries
-- publish immediately and are recorded with status 'auto_published'.
-- Pending/approved/rejected remain valid for any earlier rows.

ALTER TABLE public.sds_submissions
  DROP CONSTRAINT IF EXISTS sds_submissions_status_check;

ALTER TABLE public.sds_submissions
  ADD CONSTRAINT sds_submissions_status_check
  CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'auto_published'));
