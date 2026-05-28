-- 20260528190000_pilot_safety_weekly_sms_cron.sql
--
-- Hourly pg_cron job that drives the Pilot Safety weekly SMS edge function.
--
-- Prerequisites (idempotent):
--   * pg_cron and pg_net extensions enabled.
--   * supabase_vault secret 'pilot_safety_cron_service_key' holding the project
--     service-role key (so net.http_post can authenticate against the edge
--     function). Create it with:
--       SELECT vault.create_secret('<service-role JWT>', 'pilot_safety_cron_service_key');
--   * Edge function `send-weekly-pilot-safety` deployed.
--
-- This migration only schedules the job. If the job already exists with this
-- name, cron.schedule replaces its schedule + command in place.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'pilot-safety-weekly-sms',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://ueoqqioqfqarzubdqxhw.supabase.co/functions/v1/send-weekly-pilot-safety',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'pilot_safety_cron_service_key'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
