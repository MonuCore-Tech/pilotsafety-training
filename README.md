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
| `/api/enroll` | POST: upsert GHL contact + enroll in workflow |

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
```
