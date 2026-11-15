#!/usr/bin/env node
// scripts/sds-admin.mjs
//
// Add, list, or unpublish Safety Data Sheets for Pilot #1357 Plant City.
// Uploads PDFs to the public "sds" Storage bucket and inserts a row in
// sds_documents. Scoped to that table/bucket only.
//
// Credentials: .env.local (NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_KEY)
// or the same process.env vars. The service key is never printed.
//
// Usage:
//   node scripts/sds-admin.mjs list
//   node scripts/sds-admin.mjs add --file ./sheet.pdf --product "Name" \
//        [--manufacturer "Acme"] [--trade "Roofing"] [--hazard "Flammable"] [--confirm]
//   node scripts/sds-admin.mjs deactivate <id> [--confirm]
//
// Writes are dry-run unless --confirm is passed. No deletes.

import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(__dirname, '..')

// Keep in sync with lib/project.ts
const PILOT_PROJECT_ID = 'aca2f684-b09f-4c6a-b884-acdfe77c9751'
const SDS_BUCKET = 'sds'
const MAX_BYTES = 20 * 1024 * 1024

function fail(msg) {
  console.error(`\n❌ ${msg}\n`)
  process.exit(1)
}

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

function parseFlags(argv) {
  const flags = {}
  for (const a of argv) {
    if (!a.startsWith('--')) continue
    const [k, ...rest] = a.slice(2).split('=')
    flags[k] = rest.length ? rest.join('=') : true
  }
  return flags
}

function slugProductName(name) {
  const slug = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || 'sds'
}

function publicUrl(filePath) {
  const { url } = loadEnv()
  return `${url.replace(/\/$/, '')}/storage/v1/object/public/${SDS_BUCKET}/${filePath}`
}

async function cmdList() {
  const supabase = client()
  const { data, error } = await supabase
    .from('sds_documents')
    .select('id, product_name, manufacturer, trade, hazard_notes, file_path, uploaded_at, active, project_id')
    .eq('project_id', PILOT_PROJECT_ID)
    .order('uploaded_at', { ascending: false })
  if (error) fail(`List failed: ${error.message}`)
  console.log(`\n📋 sds_documents for Pilot #1357 (${data.length}):`)
  console.log(JSON.stringify(data, null, 2))
  console.log('')
}

async function cmdAdd(flags) {
  const fileArg = flags.file
  const product = typeof flags.product === 'string' ? flags.product.trim() : ''
  if (!fileArg) fail('add requires --file=/path/to/sheet.pdf')
  if (!product) fail('add requires --product="Product Name"')

  const filePathOnDisk = resolve(String(fileArg))
  let stat
  try {
    stat = statSync(filePathOnDisk)
  } catch {
    fail(`File not found: ${filePathOnDisk}`)
  }
  if (!stat.isFile()) fail(`Not a file: ${filePathOnDisk}`)
  if (stat.size === 0) fail('File is empty.')
  if (stat.size > MAX_BYTES) fail('PDF must be 20 MB or smaller.')
  if (!filePathOnDisk.toLowerCase().endsWith('.pdf')) fail('Only PDF files are accepted.')

  const id = randomUUID()
  const objectPath = `${PILOT_PROJECT_ID}/${id}_${slugProductName(product)}.pdf`
  const row = {
    id,
    project_id: PILOT_PROJECT_ID,
    product_name: product,
    manufacturer: typeof flags.manufacturer === 'string' && flags.manufacturer.trim() ? flags.manufacturer.trim() : null,
    trade: typeof flags.trade === 'string' && flags.trade.trim() ? flags.trade.trim() : null,
    hazard_notes: typeof flags.hazard === 'string' && flags.hazard.trim() ? flags.hazard.trim() : null,
    file_path: objectPath,
    active: true,
  }

  console.log(`\n📄 Local file: ${filePathOnDisk} (${stat.size} bytes)`)
  console.log(`✏️  Proposed sds_documents row:`)
  console.log(JSON.stringify(row, null, 2))
  console.log(`🔗 Public URL would be:\n   ${publicUrl(objectPath)}`)

  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing uploaded or inserted. Re-run with --confirm to add this sheet.\n`)
    return
  }

  const supabase = client()
  const bytes = readFileSync(filePathOnDisk)
  const { error: uploadError } = await supabase.storage
    .from(SDS_BUCKET)
    .upload(objectPath, bytes, { contentType: 'application/pdf', upsert: false })
  if (uploadError) fail(`Storage upload failed: ${uploadError.message}`)

  const { data, error } = await supabase
    .from('sds_documents')
    .insert(row)
    .select('id, product_name, file_path, uploaded_at')
    .single()
  if (error || !data) {
    await supabase.storage.from(SDS_BUCKET).remove([objectPath])
    fail(`Insert failed${error ? `: ${error.message}` : ''}. Uploaded file was removed.`)
  }

  console.log(`\n✅ Added SDS "${data.product_name}" (${data.id})`)
  console.log(`   ${publicUrl(data.file_path)}\n`)
}

async function cmdDeactivate(id, flags) {
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    fail('deactivate requires a valid row UUID (from list).')
  }
  const supabase = client()
  const { data: rows, error } = await supabase
    .from('sds_documents')
    .select('id, product_name, file_path, active, project_id')
    .eq('id', id)
  if (error) fail(`Lookup failed: ${error.message}`)
  if (!rows.length) fail(`No SDS row with id ${id} — nothing changed.`)
  const row = rows[0]
  if (row.project_id !== PILOT_PROJECT_ID) fail('Refusing to change a row that is not on Pilot #1357.')

  console.log(`\n🗃️  Row to unpublish (active -> false):`)
  console.log(JSON.stringify(row, null, 2))
  if (!row.active) {
    console.log(`\n✅ Already inactive. Nothing to do.\n`)
    return
  }
  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing changed. Re-run with --confirm to unpublish this sheet.\n`)
    return
  }

  const { error: updErr } = await supabase
    .from('sds_documents')
    .update({ active: false })
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (updErr) fail(`Update failed: ${updErr.message}`)
  console.log(`\n✅ Unpublished ${row.product_name} (${id}). The PDF was left in storage.\n`)
}

const [cmd, maybeId, ...rest] = process.argv.slice(2)
const flags = parseFlags([maybeId, ...rest].filter(Boolean))

if (cmd === 'list') {
  await cmdList()
} else if (cmd === 'add') {
  await cmdAdd(parseFlags(process.argv.slice(3)))
} else if (cmd === 'deactivate' && maybeId) {
  await cmdDeactivate(maybeId, parseFlags(rest))
} else {
  console.log(`Pilot #1357 SDS admin (sds_documents + storage bucket "${SDS_BUCKET}")

  node scripts/sds-admin.mjs list
  node scripts/sds-admin.mjs add --file=./sheet.pdf --product="Name" [--manufacturer="Acme"] [--trade="Roofing"] [--hazard="Flammable"] [--confirm]
  node scripts/sds-admin.mjs deactivate <id> [--confirm]

Writes are dry-run unless --confirm is passed. No deletes.`)
  process.exit(cmd ? 1 : 0)
}
