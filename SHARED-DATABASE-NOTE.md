# ⚠️ This app shares Jobsitech's production database

This repo is standalone (own GitHub repo, own Vercel deploy at
pilotsafety.training), but it is **NOT** data-independent.

## The one thing to remember

This app reads/writes **Supabase project `ueoqqioqfqarzubdqxhw`**, which is the
**Jobsitech production database** (`~/Projects/Super_CRM/Jobsitech`). The same
database powers the Jobsitech construction-management platform.

- Pilot Flying J is also a seeded **client/project inside Jobsitech**.
- This app is effectively the worker-facing safety-training arm of that client.

## Before you change the schema

Two repos write migrations to one database, and neither knows about the other's
migration history. **Before adding or changing any migration here**, check the
other side first:

```
~/Projects/Super_CRM/Jobsitech/supabase/migrations/
```

- This repo owns: `video_completions`, `sds_documents`, `sds_libraries`, `sds_submissions`, `sds_submission_files`, the public Storage bucket `sds`, the private bucket `sds-pending`, and the weekly-SMS `pg_cron` job.
- Jobsitech owns everything else.

Full context and the decision to keep the repos separate (2026-06-02) lives in:
`~/Projects/Super_CRM/Jobsitech/docs/pilot-safety-training-relationship.md`
