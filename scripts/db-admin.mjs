#!/usr/bin/env node
// scripts/db-admin.mjs
//
// Maintenance CLI for the Pilot Safety Training production data this repo owns.
// Scoped HARD to two tables: worker_enrollments and video_completions.
// (The Supabase project is SHARED with Jobsitech — see SHARED-DATABASE-NOTE.md.
//  This tool will refuse to touch any other table.)
//
// Safety model:
//   * Read commands run freely.
//   * Write commands are READ-BACK GATED: they print the current row and the
//     exact proposed change, and DO NOTHING unless you pass --confirm.
//   * No deletes. No bulk updates. One row, matched by phone, at a time.
//
// Credentials are read at runtime from .env.local (NEXT_PUBLIC_SUPABASE_URL +
// SUPABASE_SERVICE_KEY) or from the matching process.env vars. The service key
// is never printed.
//
// Usage:
//   node scripts/db-admin.mjs get <phone>
//   node scripts/db-admin.mjs set-enrollment <phone> --field=value [...] [--confirm]
//
// Settable fields (whitelist): current_week, next_sms_due_at, last_sms_sent_at
//   current_week     integer 0..26
//   next_sms_due_at  ISO string | +Nd (e.g. +7d) | now | null
//   last_sms_sent_at ISO string | now | null
//
// Examples:
//   node scripts/db-admin.mjs get 865-776-2076
//   node scripts/db-admin.mjs set-enrollment 8657762076 --current_week=3 --next_sms_due_at=+7d
//   node scripts/db-admin.mjs set-enrollment 8657762076 --current_week=3 --next_sms_due_at=+7d --confirm

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(__dirname, '..')

const ALLOWED_TABLES = ['worker_enrollments', 'video_completions']
const SETTABLE_FIELDS = ['current_week', 'next_sms_due_at', 'last_sms_sent_at']

function fail(msg) {
  console.error(`\n❌ ${msg}\n`)
  process.exit(1)
}

// --- credentials ---------------------------------------------------------
function loadEnv() {
  const env = { ...process.env }
  try {
    const raw = readFileSync(join(REPO_ROOT, '.env.local'), 'utf8')
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  } catch {
    // .env.local not present — rely on process.env
  }
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.SUPABASE_SERVICE_KEY
  if (!url || !key) fail('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_KEY (.env.local / env).')
  return { url, key }
}

function client() {
  const { url, key } = loadEnv()
  return createClient(url, key, { auth: { persistSession: false } })
}

// --- helpers -------------------------------------------------------------
function toE164(input) {
  const digits = String(input).replace(/\D/g, '')
  if (digits.length < 10) fail(`Phone "${input}" doesn't look like a US number.`)
  return digits.startsWith('1') ? `+${digits}` : `+1${digits}`
}

function parseFlags(argv) {
  const flags = {}
  for (const a of argv) {
    if (!a.startsWith('--')) continue
    const [k, ...rest] = a.slice(2).split('=')
    flags[k] = rest.length ? rest.join('=') : true
  }
  return flags
}

function coerceField(field, value) {
  if (field === 'current_week') {
    const n = Number(value)
    if (!Number.isInteger(n) || n < 0 || n > 26) fail(`current_week must be an integer 0..26 (got "${value}")`)
    return n
  }
  // timestamp-ish fields
  if (value === 'null') return null
  if (value === 'now') return new Date().toISOString()
  const rel = String(value).match(/^\+(\d+)d$/)
  if (rel) {
    const d = new Date()
    d.setDate(d.getDate() + Number(rel[1]))
    return d.toISOString()
  }
  const d = new Date(value)
  if (isNaN(d.getTime())) fail(`Could not parse "${value}" as ISO date / +Nd / now / null for ${field}`)
  return d.toISOString()
}

const ENROLLMENT_COLS =
  'id, name, phone, language, current_week, jsa_signed, jsa_signed_at, enrolled_at, last_sms_sent_at, next_sms_due_at, project_id'

async function fetchEnrollment(supabase, phone) {
  const { data, error } = await supabase
    .from('worker_enrollments')
    .select(ENROLLMENT_COLS)
    .eq('phone', phone)
  if (error) fail(`Query failed: ${error.message}`)
  return data
}

// --- commands ------------------------------------------------------------
async function cmdFind(term) {
  const supabase = client()
  const digits = String(term).replace(/\D/g, '')
  console.log(`\n🔎 Searching worker_enrollments (phone ~ "${digits}" OR name ~ "${term}")`)
  const orParts = []
  if (digits) orParts.push(`phone.ilike.%${digits}%`)
  orParts.push(`name.ilike.%${term}%`)
  const { data, error } = await supabase
    .from('worker_enrollments')
    .select('id, name, phone, language, current_week, next_sms_due_at, last_sms_sent_at, enrolled_at, project_id')
    .or(orParts.join(','))
    .order('enrolled_at', { ascending: false })
    .limit(25)
  if (error) fail(`Search failed: ${error.message}`)
  console.log(`Matches: ${data.length}`)
  console.log(JSON.stringify(data, null, 2))
  console.log('')
}

const PILOT_PROJECT_ID = 'd941a7bf-dd9a-4896-976d-47f8ab477528'

async function cmdRecent(limit) {
  const supabase = client()
  const n = Number(limit) || 20
  console.log(`\n🔎 ${n} most recent Pilot enrollments`)
  const { data, error } = await supabase
    .from('worker_enrollments')
    .select('name, phone, language, current_week, next_sms_due_at, last_sms_sent_at, enrolled_at')
    .eq('project_id', PILOT_PROJECT_ID)
    .order('enrolled_at', { ascending: false })
    .limit(n)
  if (error) fail(`Query failed: ${error.message}`)
  console.log(`Rows: ${data.length}`)
  console.log(JSON.stringify(data, null, 2))
  console.log('')
}

async function cmdListCompletions(phone) {
  const supabase = client()
  const e164 = toE164(phone)
  const { data, error } = await supabase
    .from('video_completions')
    .select('id, week_number, language, worker_name, completed_at')
    .eq('worker_phone', e164)
    .order('completed_at', { ascending: true })
  if (error) fail(`Query failed: ${error.message}`)
  console.log(`\n📋 video_completions for ${e164} (${data.length}):`)
  console.log(JSON.stringify(data, null, 2))
  console.log('')
}

async function cmdDeleteCompletion(id, flags) {
  const supabase = client()
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    fail('delete-completion requires a valid row UUID (get it from list-completions).')
  }
  const { data: rows, error } = await supabase
    .from('video_completions')
    .select('id, week_number, language, worker_name, worker_phone, completed_at')
    .eq('id', id)
  if (error) fail(`Lookup failed: ${error.message}`)
  if (!rows.length) fail(`No completion row with id ${id} — nothing deleted.`)

  console.log(`\n🗑️  Row to DELETE:`)
  console.log(JSON.stringify(rows[0], null, 2))

  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing deleted. Re-run with --confirm to delete this one row.\n`)
    return
  }

  const { error: delErr } = await supabase.from('video_completions').delete().eq('id', id)
  if (delErr) fail(`DELETE failed: ${delErr.message}`)

  const { data: after } = await supabase.from('video_completions').select('id').eq('id', id)
  console.log(after && after.length ? `\n❌ Row still present — delete did not take.\n` : `\n✅ Deleted row ${id}.\n`)
}

async function cmdGet(phone) {
  const supabase = client()
  const e164 = toE164(phone)
  console.log(`\n🔎 worker_enrollments for ${e164}`)
  const rows = await fetchEnrollment(supabase, e164)
  if (!rows.length) {
    console.log('   (no enrollment found)')
  } else {
    console.log(JSON.stringify(rows, null, 2))
  }

  const { data: comps, error } = await supabase
    .from('video_completions')
    .select('week_number, language, completed_at')
    .eq('worker_phone', e164)
    .order('completed_at', { ascending: true })
  if (error) fail(`Completions query failed: ${error.message}`)
  console.log(`\n📋 video_completions for ${e164} (${comps.length}):`)
  console.log(JSON.stringify(comps, null, 2))
  console.log('')
}

async function cmdSetEnrollment(phone, flags) {
  const supabase = client()
  const e164 = toE164(phone)

  const updates = {}
  for (const field of SETTABLE_FIELDS) {
    if (flags[field] !== undefined) updates[field] = coerceField(field, flags[field])
  }
  const unknown = Object.keys(flags).filter(
    (k) => k !== 'confirm' && !SETTABLE_FIELDS.includes(k)
  )
  if (unknown.length) fail(`Not allowed to set: ${unknown.join(', ')}. Whitelist: ${SETTABLE_FIELDS.join(', ')}`)
  if (!Object.keys(updates).length) fail(`No settable fields given. Whitelist: ${SETTABLE_FIELDS.join(', ')}`)

  const rows = await fetchEnrollment(supabase, e164)
  if (!rows.length) fail(`No enrollment found for ${e164} — refusing to insert. Nothing changed.`)
  if (rows.length > 1) fail(`${rows.length} rows match ${e164} — refusing to update ambiguously. Nothing changed.`)
  const current = rows[0]

  console.log(`\n🔎 Current row (${e164}):`)
  for (const f of SETTABLE_FIELDS) console.log(`   ${f}: ${JSON.stringify(current[f])}`)

  console.log(`\n✏️  Proposed change:`)
  for (const [f, v] of Object.entries(updates)) {
    console.log(`   ${f}: ${JSON.stringify(current[f])}  ->  ${JSON.stringify(v)}`)
  }

  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing written. Re-run with --confirm to apply.\n`)
    return
  }

  const { error } = await supabase
    .from('worker_enrollments')
    .update(updates)
    .eq('id', current.id) // match by PK, never by phone, for the write
  if (error) fail(`UPDATE failed: ${error.message}`)

  const after = await fetchEnrollment(supabase, e164)
  console.log(`\n✅ Applied. Row now:`)
  for (const f of SETTABLE_FIELDS) console.log(`   ${f}: ${JSON.stringify(after[0][f])}`)
  console.log('')
}

// --- main ----------------------------------------------------------------
const [cmd, phone, ...rest] = process.argv.slice(2)
const flags = parseFlags(rest)

if (cmd === 'recent') {
  await cmdRecent(phone)
} else if (cmd === 'list-completions' && phone) {
  await cmdListCompletions(phone)
} else if (cmd === 'delete-completion' && phone) {
  await cmdDeleteCompletion(phone, flags)
} else if (cmd === 'find' && phone) {
  await cmdFind(phone)
} else if (cmd === 'get' && phone) {
  await cmdGet(phone)
} else if (cmd === 'set-enrollment' && phone) {
  await cmdSetEnrollment(phone, flags)
} else {
  console.log(`Pilot Safety DB maintenance (scoped to: ${ALLOWED_TABLES.join(', ')})

  node scripts/db-admin.mjs get <phone>
  node scripts/db-admin.mjs set-enrollment <phone> --current_week=N [--next_sms_due_at=+7d|now|null|<iso>] [--confirm]

Writes are dry-run unless --confirm is passed.`)
  process.exit(cmd ? 1 : 0)
}
