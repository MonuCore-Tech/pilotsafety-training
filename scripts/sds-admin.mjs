#!/usr/bin/env node
// scripts/sds-admin.mjs
//
// Add, list, or unpublish Safety Data Sheets for Pilot #1357 Plant City.
// Uploads PDFs to the public "sds" Storage bucket and inserts a row in
// sds_documents, or register an external subcontractor library in sds_libraries.
// Scoped to those tables / the sds bucket only.
//
// Credentials: .env.local (NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_KEY)
// or the same process.env vars. The service key is never printed.
//
// Usage:
//   node scripts/sds-admin.mjs list
//   node scripts/sds-admin.mjs add --file ./sheet.pdf --product "Name" \
//        [--manufacturer "Acme"] [--trade "Roofing"] [--hazard "Flammable"] [--confirm]
//   node scripts/sds-admin.mjs deactivate <id> [--confirm]   (alias: remove)
//   node scripts/sds-admin.mjs list-libraries
//   node scripts/sds-admin.mjs add-library --name="SPATCO — Fuel Systems SDS Library" \
//        --url="https://spatco.sds.center/" [--company="SPATCO"] [--trade="Fuel Systems"] [--sort=10] [--confirm]
//   node scripts/sds-admin.mjs deactivate-library <id> [--confirm]   (alias: remove-library)
//   node scripts/sds-admin.mjs list-pending
//   node scripts/sds-admin.mjs approve <submission-id> [--confirm]
//   node scripts/sds-admin.mjs reject <submission-id> [--confirm]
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


function assertHttpsUrl(value) {
  let parsed
  try {
    parsed = new URL(String(value))
  } catch {
    fail(`Invalid URL: ${value}`)
  }
  if (parsed.protocol !== 'https:') fail('Library URL must be https://')
  return parsed.toString()
}

async function cmdListLibraries() {
  const supabase = client()
  const { data, error } = await supabase
    .from('sds_libraries')
    .select('id, name, company, trade, url, sort_order, created_at, active, project_id')
    .eq('project_id', PILOT_PROJECT_ID)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
  if (error) fail(`List failed: ${error.message}`)
  console.log(`\n📚 sds_libraries for Pilot #1357 (${data.length}):`)
  console.log(JSON.stringify(data, null, 2))
  console.log('')
}

async function cmdAddLibrary(flags) {
  const name = typeof flags.name === 'string' ? flags.name.trim() : ''
  if (!name) fail('add-library requires --name="Display Name"')
  if (!flags.url) fail('add-library requires --url="https://..."')
  const url = assertHttpsUrl(flags.url)
  const sort = flags.sort === undefined ? 0 : Number(flags.sort)
  if (!Number.isInteger(sort)) fail('--sort must be an integer')

  const row = {
    project_id: PILOT_PROJECT_ID,
    name,
    company: typeof flags.company === 'string' && flags.company.trim() ? flags.company.trim() : null,
    trade: typeof flags.trade === 'string' && flags.trade.trim() ? flags.trade.trim() : null,
    poc_name: typeof flags['poc-name'] === 'string' && flags['poc-name'].trim() ? flags['poc-name'].trim() : null,
    poc_phone: typeof flags['poc-phone'] === 'string' && flags['poc-phone'].trim() ? flags['poc-phone'].trim() : null,
    poc_email: typeof flags['poc-email'] === 'string' && flags['poc-email'].trim() ? flags['poc-email'].trim() : null,
    url,
    sort_order: sort,
    active: true,
  }

  console.log(`\n✏️  Proposed sds_libraries row:`)
  console.log(JSON.stringify(row, null, 2))

  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing inserted. Re-run with --confirm to add this library.\n`)
    return
  }

  const supabase = client()
  const { data: existing, error: findErr } = await supabase
    .from('sds_libraries')
    .select('id, name, url, active')
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('url', url)
  if (findErr) fail(`Lookup failed: ${findErr.message}`)
  if (existing.length) {
    const { data, error } = await supabase
      .from('sds_libraries')
      .update({
        name: row.name,
        company: row.company,
        trade: row.trade,
        poc_name: row.poc_name,
        poc_phone: row.poc_phone,
        poc_email: row.poc_email,
        sort_order: row.sort_order,
        active: true,
      })
      .eq('id', existing[0].id)
      .select('id, name, url, active')
      .single()
    if (error) fail(`Update failed: ${error.message}`)
    console.log(`\n✅ Updated existing library "${data.name}" (${data.id})\n   ${data.url}\n`)
    return
  }

  const { data, error } = await supabase
    .from('sds_libraries')
    .insert(row)
    .select('id, name, url, created_at')
    .single()
  if (error || !data) fail(`Insert failed${error ? `: ${error.message}` : ''}.`)
  console.log(`\n✅ Added library "${data.name}" (${data.id})\n   ${data.url}\n`)
}

async function cmdDeactivateLibrary(id, flags) {
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    fail('deactivate-library requires a valid row UUID (from list-libraries).')
  }
  const supabase = client()
  const { data: rows, error } = await supabase
    .from('sds_libraries')
    .select('id, name, url, active, project_id')
    .eq('id', id)
  if (error) fail(`Lookup failed: ${error.message}`)
  if (!rows.length) fail(`No library row with id ${id} — nothing changed.`)
  const row = rows[0]
  if (row.project_id !== PILOT_PROJECT_ID) fail('Refusing to change a row that is not on Pilot #1357.')

  console.log(`\n🗃️  Row to unpublish (active -> false):`)
  console.log(JSON.stringify(row, null, 2))
  if (!row.active) {
    console.log(`\n✅ Already inactive. Nothing to do.\n`)
    return
  }
  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing changed. Re-run with --confirm to unpublish this library.\n`)
    return
  }

  const { error: updErr } = await supabase
    .from('sds_libraries')
    .update({ active: false })
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (updErr) fail(`Update failed: ${updErr.message}`)
  console.log(`\n✅ Unpublished ${row.name} (${id}).\n`)
}



const SDS_PENDING_BUCKET = 'sds-pending'

function libraryDisplayName(company, trade) {
  const c = String(company || '').trim()
  const t = String(trade || '').trim()
  return t ? `${c} — ${t} SDS Library` : `${c} SDS Library`
}

async function cmdListPending() {
  const supabase = client()
  const { data, error } = await supabase
    .from('sds_submissions')
    .select('id, company_name, trade, poc_name, poc_phone, poc_email, library_url, notes, status, created_at, sds_submission_files ( id, product_name, original_filename, file_path, file_size )')
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
  if (error) fail(`List failed: ${error.message}`)
  console.log(`\n⏳ Pending SDS submissions for Pilot #1357 (${data.length}):`)
  console.log(JSON.stringify(data, null, 2))
  console.log('')
}

async function cmdApprove(id, flags) {
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    fail('approve requires a valid submission UUID (from list-pending).')
  }
  const supabase = client()
  const { data: rows, error } = await supabase
    .from('sds_submissions')
    .select('id, project_id, company_name, trade, poc_name, poc_phone, poc_email, library_url, notes, status')
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (error) fail(`Lookup failed: ${error.message}`)
  if (!rows.length) fail(`No submission with id ${id}.`)
  const sub = rows[0]
  if (sub.status !== 'pending') fail(`Submission is ${sub.status}, not pending.`)

  const { data: files, error: fileErr } = await supabase
    .from('sds_submission_files')
    .select('id, product_name, original_filename, file_path, file_size')
    .eq('submission_id', sub.id)
  if (fileErr) fail(`Files lookup failed: ${fileErr.message}`)

  console.log(`\n✅ Proposed approve of ${sub.company_name} (${sub.id}):`)
  console.log(JSON.stringify({ submission: sub, files }, null, 2))
  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing published. Re-run with --confirm to approve.\n`)
    return
  }

  const poc = {
    company: sub.company_name,
    poc_name: sub.poc_name,
    poc_phone: sub.poc_phone,
    poc_email: sub.poc_email,
  }

  let published = 0
  for (const file of files || []) {
    const { data: blob, error: dlErr } = await supabase.storage
      .from(SDS_PENDING_BUCKET)
      .download(file.file_path)
    if (dlErr || !blob) fail(`Could not read pending file ${file.original_filename}: ${dlErr?.message || 'missing'}`)
    const docId = randomUUID()
    const productName = (file.product_name || '').trim() || file.original_filename.replace(/\.pdf$/i, '') || 'SDS'
    const destPath = `${PILOT_PROJECT_ID}/${docId}_${slugProductName(productName)}.pdf`
    const buffer = Buffer.from(await blob.arrayBuffer())
    const { error: upErr } = await supabase.storage.from(SDS_BUCKET).upload(destPath, buffer, {
      contentType: 'application/pdf',
      upsert: false,
    })
    if (upErr) fail(`Could not publish ${file.original_filename}: ${upErr.message}`)
    const { data: doc, error: insErr } = await supabase
      .from('sds_documents')
      .insert({
        id: docId,
        project_id: PILOT_PROJECT_ID,
        product_name: productName,
        trade: sub.trade,
        hazard_notes: sub.notes,
        file_path: destPath,
        active: true,
        ...poc,
      })
      .select('id')
      .single()
    if (insErr || !doc) {
      await supabase.storage.from(SDS_BUCKET).remove([destPath])
      fail(`Could not create SDS record: ${insErr?.message || 'unknown'}`)
    }
    await supabase.from('sds_submission_files').update({ published_document_id: doc.id }).eq('id', file.id)
    published += 1
  }

  let libraryId = null
  if (sub.library_url) {
    const name = libraryDisplayName(sub.company_name, sub.trade)
    const { data: existing, error: findErr } = await supabase
      .from('sds_libraries')
      .select('id')
      .eq('project_id', PILOT_PROJECT_ID)
      .eq('url', sub.library_url)
    if (findErr) fail(`Library lookup failed: ${findErr.message}`)
    if (existing?.length) {
      const { error: updErr } = await supabase
        .from('sds_libraries')
        .update({ name, company: sub.company_name, trade: sub.trade, ...poc, active: true })
        .eq('id', existing[0].id)
      if (updErr) fail(`Library update failed: ${updErr.message}`)
      libraryId = existing[0].id
    } else {
      const { data: created, error: libErr } = await supabase
        .from('sds_libraries')
        .insert({
          project_id: PILOT_PROJECT_ID,
          name,
          company: sub.company_name,
          trade: sub.trade,
          url: sub.library_url,
          ...poc,
          active: true,
        })
        .select('id')
        .single()
      if (libErr || !created) fail(`Library insert failed: ${libErr?.message || 'unknown'}`)
      libraryId = created.id
    }
  }

  const { error: closeErr } = await supabase
    .from('sds_submissions')
    .update({
      status: 'approved',
      reviewed_at: new Date().toISOString(),
      approved_library_id: libraryId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sub.id)
    .eq('status', 'pending')
  if (closeErr) fail(`Could not mark approved: ${closeErr.message}`)
  console.log(`\n✅ Approved ${sub.company_name}. Published ${published} PDF(s)${libraryId ? ` and library ${libraryId}` : ''}.\n`)
}

async function cmdReject(id, flags) {
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    fail('reject requires a valid submission UUID (from list-pending).')
  }
  const supabase = client()
  const { data: rows, error } = await supabase
    .from('sds_submissions')
    .select('id, company_name, status, project_id')
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (error) fail(`Lookup failed: ${error.message}`)
  if (!rows.length) fail(`No submission with id ${id}.`)
  const sub = rows[0]
  if (sub.status !== 'pending') fail(`Submission is ${sub.status}, not pending.`)
  console.log(`\n🗃️  Reject ${sub.company_name} (${sub.id})`)
  if (!flags.confirm) {
    console.log(`\n🟡 DRY RUN — nothing changed. Re-run with --confirm to reject.\n`)
    return
  }
  const { error: updErr } = await supabase
    .from('sds_submissions')
    .update({
      status: 'rejected',
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('status', 'pending')
  if (updErr) fail(`Update failed: ${updErr.message}`)
  console.log(`\n✅ Rejected ${sub.company_name} (${id}). Nothing was published to /sds.\n`)
}


const [cmd, maybeId, ...rest] = process.argv.slice(2)
const flags = parseFlags([maybeId, ...rest].filter(Boolean))

if (cmd === 'list') {
  await cmdList()
} else if (cmd === 'add') {
  await cmdAdd(parseFlags(process.argv.slice(3)))
} else if ((cmd === 'deactivate' || cmd === 'remove') && maybeId) {
  await cmdDeactivate(maybeId, parseFlags(rest))
} else if (cmd === 'list-libraries') {
  await cmdListLibraries()
} else if (cmd === 'add-library') {
  await cmdAddLibrary(parseFlags(process.argv.slice(3)))
} else if ((cmd === 'deactivate-library' || cmd === 'remove-library') && maybeId) {
  await cmdDeactivateLibrary(maybeId, parseFlags(rest))
} else if (cmd === 'list-pending') {
  await cmdListPending()
} else if (cmd === 'approve' && maybeId) {
  await cmdApprove(maybeId, parseFlags(rest))
} else if (cmd === 'reject' && maybeId) {
  await cmdReject(maybeId, parseFlags(rest))
} else {
  console.log(`Pilot #1357 SDS admin (sds_documents, sds_libraries, sds_submissions, storage buckets "${SDS_BUCKET}" / "sds-pending")

  node scripts/sds-admin.mjs list
  node scripts/sds-admin.mjs add --file=./sheet.pdf --product="Name" [--manufacturer="Acme"] [--trade="Roofing"] [--hazard="Flammable"] [--confirm]
  node scripts/sds-admin.mjs deactivate <id> [--confirm]   (alias: remove)
  node scripts/sds-admin.mjs list-libraries
  node scripts/sds-admin.mjs add-library --name="SPATCO — Fuel Systems SDS Library" --url="https://spatco.sds.center/" [--company="SPATCO"] [--trade="Fuel Systems"] [--sort=10] [--confirm]
  node scripts/sds-admin.mjs deactivate-library <id> [--confirm]   (alias: remove-library)
  node scripts/sds-admin.mjs list-pending
  node scripts/sds-admin.mjs approve <submission-id> [--confirm]
  node scripts/sds-admin.mjs reject <submission-id> [--confirm]

Writes are dry-run unless --confirm is passed. No deletes.`)
  process.exit(cmd ? 1 : 0)
}
