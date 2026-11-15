export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { PILOT_PROJECT_ID } from '@/lib/project'
import { SDS_PENDING_BUCKET } from '@/lib/sds'
import { sdsServiceClient, tokenMatches } from '@/lib/sds-server'

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Expected JSON' }, { status: 400 })
  }

  const submissionId = String(body.submission_id || '').trim()
  const completeToken = String(body.complete_token || '').trim()
  if (!submissionId || !completeToken) {
    return NextResponse.json({ error: 'Missing submission' }, { status: 400 })
  }

  const supabase = sdsServiceClient()
  const { data: rows, error } = await supabase
    .from('sds_submissions')
    .select('id, status, complete_token_hash, project_id')
    .eq('id', submissionId)
    .eq('project_id', PILOT_PROJECT_ID)
  if (error || !rows?.length) {
    return NextResponse.json({ error: 'Submission not found' }, { status: 404 })
  }
  const row = rows[0]
  if (!tokenMatches(completeToken, row.complete_token_hash)) {
    return NextResponse.json({ error: 'Submission not found' }, { status: 404 })
  }
  if (row.status === 'pending' || row.status === 'approved') {
    return NextResponse.json({ ok: true, thankYou: '/sds/submit/thankyou' })
  }
  if (row.status !== 'draft') {
    return NextResponse.json({ error: 'Submission is no longer open' }, { status: 400 })
  }

  const { data: files, error: fileErr } = await supabase
    .from('sds_submission_files')
    .select('id, file_path, original_filename')
    .eq('submission_id', row.id)
  if (fileErr) {
    return NextResponse.json({ error: 'Could not finish submission' }, { status: 500 })
  }

  for (const file of files || []) {
    const { data, error: statErr } = await supabase.storage
      .from(SDS_PENDING_BUCKET)
      .list(file.file_path.split('/').slice(0, -1).join('/'), {
        search: file.file_path.split('/').pop(),
      })
    const found = (data || []).some((obj) => file.file_path.endsWith(obj.name))
    if (statErr || !found) {
      // Fallback: try a download/head via createSignedUrl expiry
      const { data: signed, error: signErr } = await supabase.storage
        .from(SDS_PENDING_BUCKET)
        .createSignedUrl(file.file_path, 10)
      if (signErr || !signed?.signedUrl) {
        return NextResponse.json(
          { error: `Upload was incomplete for ${file.original_filename}. Please try again.` },
          { status: 400 }
        )
      }
    }
  }

  const { error: updErr } = await supabase
    .from('sds_submissions')
    .update({
      status: 'pending',
      complete_token_hash: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .eq('status', 'draft')
  if (updErr) {
    return NextResponse.json({ error: 'Could not finish submission' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, thankYou: '/sds/submit/thankyou' })
}
