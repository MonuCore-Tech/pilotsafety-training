-- Create video_completions table
-- Run this in the Supabase SQL Editor at:
-- https://supabase.com/dashboard/project/ueoqqioqfqarzubdqxhw/editor

CREATE TABLE IF NOT EXISTS video_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_number integer NOT NULL,
  language text NOT NULL CHECK (language IN ('en', 'es')),
  worker_name text NOT NULL,
  worker_phone text NOT NULL,
  signature_data text,
  completed_at timestamptz DEFAULT now(),
  ghl_contact_id text,
  ip_address text
);

-- Add indexes for common queries
CREATE INDEX IF NOT EXISTS idx_video_completions_phone ON video_completions(worker_phone);
CREATE INDEX IF NOT EXISTS idx_video_completions_week_lang ON video_completions(week_number, language);
CREATE INDEX IF NOT EXISTS idx_video_completions_completed_at ON video_completions(completed_at DESC);

-- Enable RLS (row-level security) but allow service role full access
ALTER TABLE video_completions ENABLE ROW LEVEL SECURITY;

-- Service role (used by API) has full access (no RLS restrictions for service_role)
-- Public/anon cannot access this table directly
CREATE POLICY "Service role only" ON video_completions
  FOR ALL
  USING (false);
