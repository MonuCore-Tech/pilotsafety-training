# Pilot Safety Training — Next.js App

Mobile-first safety training web app for Pilot Flying J construction workers.
Replaces 54 GoHighLevel (GHL) funnel pages with a single dynamic Next.js app.

## Live URLs

- **App:** https://pilotsafety-training.vercel.app (or custom domain below)
- **Custom domain:** https://pilotsafety.training

## What It Does

Workers receive an SMS with a link like:
```
https://pilotsafety.training/watch?week=W01&lang=en&name=John+Smith&phone=8651234567
```

They click it, watch a YouTube safety video, sign their name, check the acknowledgment box, and submit. The app records their completion in Supabase and adds a tag in GHL.

## Pages

| Route | Purpose |
|-------|---------|
| `/` | Redirects to `/start` |
| `/start` | Enrollment form (new workers) |
| `/watch` | Video + acknowledgment form |
| `/api/video` | GET: fetch video from Supabase |
| `/api/complete` | POST: record completion + tag GHL |
| `/sds` | Jobsite SDS database (search / open PDFs) |
| `/sds?lang=es` | Spanish SDS page |
| `/sds/submit` | Subcontractor SDS / library submission form |
| `/sds/submit/thankyou` | Submission posted confirmation |
| `/sds/admin` | Token-gated SDS upload form and remove-from-/sds tools (see below) |
| `/api/enroll` | POST: upsert GHL contact + enroll in workflow |
| `/api/sds/admin` | POST: upload an SDS PDF (requires `SDS_ADMIN_TOKEN`) |

## Setup

### 1. Clone & Install

```bash
git clone https://github.com/MonuCore-Tech/pilotsafety-training
cd pilotsafety-training
npm install
```

### 2. Environment Variables

Copy `.env.local.example` to `.env.local` and fill in values (already populated for production).

### 3. Run Dev Server

```bash
npm run dev
```

Visit http://localhost:3000/watch?week=W01&lang=en&name=Test+Worker&phone=8651234567

## Supabase Migration

The `video_completions` table has already been created in production. For new environments, run:

```sql
-- File: supabase/migrations/001_video_completions.sql
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/ueoqqioqfqarzubdqxhw/editor
```

See `supabase/migrations/001_video_completions.sql` for the full SQL.

The jobsite SDS table and `sds` Storage bucket are in `supabase/migrations/20261115153000_sds_documents.sql`. Subcontractor library links are in `supabase/migrations/20261115154500_sds_libraries.sql`. Apply in the same SQL Editor (or via the Supabase MCP `apply_migration` tool) on project `ueoqqioqfqarzubdqxhw`. Do not seed test rows.


## Jobsite SDS Database

Public page: https://pilotsafety.training/sds  
Spanish: https://pilotsafety.training/sds?lang=es

The page uses the shared header and the `Pilot #1357 | Plant City, Florida` badge from `lib/project.ts`. Crews can search by product name, manufacturer, trade/company, or optional hazard notes, then open or download the SDS PDF. When no sheets are posted, it shows:

> No SDS sheets posted yet. Ask the Superintendent.  
> (865) 776-2076

Data lives in the shared Jobsitech Supabase project (`ueoqqioqfqarzubdqxhw`):

- Table: `sds_documents` (RLS: public `SELECT` of **active** rows for project `aca2f684-b09f-4c6a-b884-acdfe77c9751` only)
- Table: `sds_libraries` (same RLS; external subcontractor SDS library links shown above the PDF list)
- Tables: `sds_submissions`, `sds_submission_files` (submission log, including `auto_published`; **not** publicly readable)
- Storage bucket: `sds` (public read; writes use the service role)
- Storage bucket: `sds-pending` (private; signed uploads via the submit API, service-role only)

Do not seed fake product PDFs. Leave the PDF list empty until a real SDS PDF is added. Subcontractor libraries (for example SPATCO) are real links, not test data.

### How to add an SDS

Preferred (assistant / laptop), from this repo with `.env.local` or env vars `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_KEY`:

```bash
# Dry run first (prints the proposed row, uploads nothing)
node scripts/sds-admin.mjs add --file=./Some-Product-SDS.pdf --product="Some Product" --manufacturer="Acme" --trade="Roofing" --hazard="Flammable"

# Then apply
node scripts/sds-admin.mjs add --file=./Some-Product-SDS.pdf --product="Some Product" --manufacturer="Acme" --trade="Roofing" --hazard="Flammable" --confirm

node scripts/sds-admin.mjs list
node scripts/sds-admin.mjs deactivate <id> --confirm   # unpublish; does not delete the PDF
```

### How to add a subcontractor SDS library

Libraries appear in the **Subcontractor SDS Libraries** section at the top of `/sds` and open in a new tab. Dry-run first:

```bash
node scripts/sds-admin.mjs add-library --name="Company — Trade SDS Library" --url="https://example.com/sds" --company="Company" --trade="Trade" --sort=20

node scripts/sds-admin.mjs add-library --name="Company — Trade SDS Library" --url="https://example.com/sds" --company="Company" --trade="Trade" --sort=20 --confirm

node scripts/sds-admin.mjs list-libraries
node scripts/sds-admin.mjs deactivate-library <id> --confirm
```

The URL must be `https://`. Re-running `add-library` with the same URL updates the existing row instead of inserting a duplicate.

### How subcontractor submissions are published

Public form: https://pilotsafety.training/sds/submit  
Thank-you: https://pilotsafety.training/sds/submit/thankyou

Submissions are published immediately to `/sds` (no review step). PDFs are copied into the public `sds` bucket as `sds_documents` rows, and library links become `sds_libraries` rows. Company, trade, and SDS POC (name, phone, and email stored; company + name + phone shown on `/sds`) are carried onto the public entries. A log row is kept in `sds_submissions` with status `auto_published`. There is no public write access to tables or buckets; the API uses the service role, with a honeypot, rate limit, and PDF-only / 20 MB validation.

### How to take down a bad entry

From this repo (dry-run first):

```bash
node scripts/sds-admin.mjs list
node scripts/sds-admin.mjs list-libraries
node scripts/sds-admin.mjs deactivate <document-id> --confirm
node scripts/sds-admin.mjs remove-library <library-id> --confirm
```

`remove` and `remove-library` are aliases for `deactivate` / `deactivate-library`. They unpublish the entry (`active = false`) without deleting the file.

Or open the token-gated admin page and use **Remove from /sds**:

```
https://pilotsafety.training/sds/admin?token=<SDS_ADMIN_TOKEN>
```


Optional web form: set `SDS_ADMIN_TOKEN` in Vercel, then open:

```
https://pilotsafety.training/sds/admin?token=<SDS_ADMIN_TOKEN>
```

If the token is missing or wrong, that route returns 404. The form posts to `/api/sds/admin` (PDF only, 20 MB max) using the service role.

The public QR code should point at `https://pilotsafety.training/sds`. New PDFs show up without reprinting the poster.

## Deployment

```bash
# Deploy to Vercel
vercel --prod
```

Environment variables must be set in Vercel dashboard or via:
```bash
vercel env add SUPABASE_SERVICE_KEY
vercel env add GHL_PIT_KEY
# etc.
```

## DNS Configuration

### To Point pilotsafety.training to Vercel

In your domain registrar (currently Cloudflare), update the DNS records:

#### Option A: CNAME (recommended for non-root domains)
```
Type: CNAME
Name: www
Value: cname.vercel-dns.com
TTL: Auto
```

#### Option B: A Records (for root domain pilotsafety.training)
```
Type: A
Name: @
Value: 76.76.21.21
TTL: Auto
```

#### Option C: Both (recommended — root + www)
```
Type: A
Name: @
Value: 76.76.21.21
TTL: Auto

Type: CNAME
Name: www
Value: cname.vercel-dns.com
TTL: Auto
```

### Current DNS (to revert if needed)
```
Type: A
Name: @
Value: 162.159.140.166  (GHL/Cloudflare proxy)
```

### After DNS Change
1. Add `pilotsafety.training` as a custom domain in Vercel dashboard
2. Vercel will auto-provision SSL
3. DNS propagation: 5 minutes (Cloudflare) to 24 hours

### go.pilotsafety.training (SMS redirect subdomain)
This subdomain should remain pointing to GHL — it handles SMS trigger link redirects.
GHL will redirect those clicks to this app's `/watch` page.

If you want to redirect directly:
```
Type: CNAME
Name: go
Value: [keep pointing to GHL for SMS trigger handling]
```

## GHL SMS Link Format

GHL sends SMS links that look like:
```
https://go.pilotsafety.training/watch?week=W01&lang=en&name={{contact.first_name}}+{{contact.last_name}}&phone={{contact.phone}}
```

These pass worker info as query params — no login required.

## Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS + custom CSS
- **Database:** Supabase (PostgreSQL)
- **CRM:** GoHighLevel (GHL)
- **Video:** YouTube embeds

## Project Structure

```
app/
  page.tsx              # Redirects to /start
  layout.tsx            # Root layout
  globals.css           # Global styles
  components/
    PilotHeader.tsx     # Red header with Pilot logo
    SignatureCanvas.tsx # Touch-friendly signature pad
  start/
    page.tsx            # Enrollment page
  sds/
    page.tsx            # Jobsite SDS database
    admin/page.tsx      # Token-gated SDS upload form
  watch/
    page.tsx            # Server component wrapper
    WatchClient.tsx     # Client-side video + form
  api/
    video/route.ts      # GET video from Supabase
    complete/route.ts   # POST completion + GHL tag
    enroll/route.ts     # POST enroll worker in GHL
supabase/
  migrations/
    001_video_completions.sql
    20261115153000_sds_documents.sql
    20261115154500_sds_libraries.sql
    20261115155000_sds_submissions.sql
    20261115155500_sds_auto_publish.sql
scripts/
  db-admin.mjs
  sds-admin.mjs
```
