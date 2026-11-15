export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { PILOT_PROJECT_ID } from '@/lib/project'
import {
  MAX_SDS_BYTES,
  MAX_SDS_FILES,
  SDS_PENDING_BUCKET,
  formatUsPhone,
  isPdfFile,
  isValidEmail,
  normalizeHttpsUrl,
  slugProductName,
} from '@/lib/sds'
import { publishSubmission } from '@/lib/sds-review'
import {
  clientIp,
  hashIp,
  newCompleteToken,
  sdsServiceClient,
} from '@/lib/sds-server'

const RATE_LIMIT = 5
const RATE_WINDOW_MS = 60 * 60 * 1000

type FileMeta = {
  name?: string
  size?: number
  type?: string
  product_name?: string
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return bad('Expected JSON')
  }

  // Honeypot: pretend success, write nothing.
  if (String(body.website || body.company_website || '').trim()) {
    return NextResponse.json({ ok: true, thankYou: '/sds/submit/thankyou' })
  }

  const companyName = String(body.company_name || '').trim()
  const trade = String(body.trade || '').trim() || null
  const pocName = String(body.poc_name || '').trim()
  const pocPhone = formatUsPhone(String(body.poc_phone || ''))
  const pocEmail = String(body.poc_email || '').trim()
  const notes = String(body.notes || '').trim() || null
  const libraryUrlRaw = String(body.library_url || '').trim()
  const libraryUrl = libraryUrlRaw ? normalizeHttpsUrl(libraryUrlRaw) : null
  const files = Array.isArray(body.files) ? (body.files as FileMeta[]) : []

  if (!companyName) return bad('Company name is required')
  if (!pocName) return bad('SDS contact name is required')
  if (!pocPhone) return bad('Enter a valid US phone number for the SDS contact')
  if (!isValidEmail(pocEmail)) return bad('Enter a valid email for the SDS contact')
  if (libraryUrlRaw && !libraryUrl) return bad('SDS library link must be an https:// URL')
  if (files.length > MAX_SDS_FILES) return bad(`You can upload at most ${MAX_SDS_FILES} PDFs`)
  if (!files.length && !libraryUrl) return bad('Upload at least one SDS PDF or provide a library link')

  for (const file of files) {
    const name = String(file.name || '')
    const size = Number(file.size || 0)
    const type = String(file.type || '')
    if (!isPdfFile({ name, type })) return bad('Only PDF files are accepted')
    if (!size || size > MAX_SDS_BYTES) return bad('Each PDF must be 20 MB or smaller')
  }

  const supabase = sdsServiceClient()
  const ip = hashIp(clientIp(request))
  const since = new Date(Date.now() - RATE_WINDOW_MS).toISOString()
  const { count, error: countErr } = await supabase
    .from('sds_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ip)
    .gte('created_at', since)
  if (countErr) return NextResponse.json({ error: 'Could not submit. Try again.' }, { status: 500 })
  if ((count || 0) >= RATE_LIMIT) {
    return NextResponse.json(
      { error: 'Too many submissions. Please try again later.' },
      { status: 429 }
    )
  }

  const urlOnly = files.length === 0
  const token = urlOnly ? null : newCompleteToken()
  const { data: submission, error: insErr } = await supabase
    .from('sds_submissions')
    .insert({
      project_id: PILOT_PROJECT_ID,
      company_name: companyName,
      trade,
      poc_name: pocName,
      poc_phone: pocPhone,
      poc_email: pocEmail,
      library_url: libraryUrl,
      notes,
      status: 'draft',
      complete_token_hash: token?.hash || null,
      ip_hash: ip,
    })
    .select('id')
    .single()
  if (insErr || !submission) {
    return NextResponse.json({ error: 'Could not submit. Try again.' }, { status: 500 })
  }

  if (urlOnly) {
    try {
      await publishSubmission(supabase, submission.id, 'auto_published')
    } catch {
      return NextResponse.json({ error: 'Could not publish. Try again.' }, { status: 500 })
    }
    return NextResponse.json({ ok: true, thankYou: '/sds/submit/thankyou' })
  }

  const uploads = []
  for (const file of files) {
    const fileId = randomUUID()
    const original = String(file.name || 'sds.pdf')
    const productName = String(file.product_name || '').trim() || null
    const path = `${PILOT_PROJECT_ID}/${submission.id}/${fileId}_${slugProductName(productName || original)}.pdf`
    const { data: signed, error: signErr } = await supabase.storage
      .from(SDS_PENDING_BUCKET)
      .createSignedUploadUrl(path)
    if (signErr || !signed) {
      await supabase.from('sds_submissions').delete().eq('id', submission.id)
      return NextResponse.json({ error: 'Could not start upload. Try again.' }, { status: 500 })
    }
    const { error: fileInsErr } = await supabase.from('sds_submission_files').insert({
      id: fileId,
      submission_id: submission.id,
      product_name: productName,
      original_filename: original,
      file_path: path,
      file_size: Number(file.size || 0),
    })
    if (fileInsErr) {
      await supabase.from('sds_submissions').delete().eq('id', submission.id)
      return NextResponse.json({ error: 'Could not start upload. Try again.' }, { status: 500 })
    }
    uploads.push({
      fileId,
      path: signed.path || path,
      token: signed.token,
      signedUrl: signed.signedUrl,
    })
  }

  return NextResponse.json({
    ok: true,
    submissionId: submission.id,
    completeToken: token!.raw,
    uploads,
  })
}
