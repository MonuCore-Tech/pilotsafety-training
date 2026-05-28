# Changelog

All notable changes to this project are documented here.

## [Unreleased]

### Added
- **Production weekly SMS automation** for Pilot Safety. New Supabase Edge Function `send-weekly-pilot-safety` (`supabase/functions/send-weekly-pilot-safety/index.ts`) replaces the unreliable in-app `/api/complete` continuation chain. Scheduled via `pg_cron` to fire hourly (`0 * * * *`) — picks up every Pilot enrollment whose `next_sms_due_at <= NOW()` and `current_week < 26`, looks up the matching `heygen_videos` row for `(language, current_week + 1)`, sends a deep-link SMS via the GHL Conversations API (Safety Series number `+18654320930`, A2P verified), and atomically bumps `current_week`, `last_sms_sent_at`, `next_sms_due_at = NOW() + 7 days`. Failed sends leave the row alone so the next hour retries. Scales to 100+ enrollments with no code change (single query, sequential per-row send). Verified end-to-end with Nick (Week 1 SMS delivered) and with 3 synthetic rows. Required `pg_cron` + `pg_net` extensions (now enabled) and a vault-stored service-role key for `net.http_post`.
- Optional **Company** field on the enrollment form (`app/start/page.tsx`) — captured at signup and persisted to `worker_enrollments.company` via `app/api/enroll/route.ts` for both new and re-enrollments. Field is optional, EN/ES labels included, uses `autoComplete="organization"`. Supabase column already existed (nullable text).

### Fixed
- GHL contact lookup in `app/api/complete/route.ts` and `app/api/enroll-complete/route.ts` was using `?phone=` which GHL's `/contacts/` endpoint rejects with HTTP 422 (`property phone should not exist`). This caused every weekly SMS via GHL to silently fail in production (the function would fall into the `if (!contact)` branch and return without sending). Switched to `?query=<digits-only>`, which is the correct documented parameter and returns the matching contact.
