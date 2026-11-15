import type { SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'crypto'
import { PILOT_PROJECT_ID } from '@/lib/project'
import {
  SDS_BUCKET,
  SDS_PENDING_BUCKET,
  libraryDisplayName,
  slugProductName,
} from '@/lib/sds'

export type SubmissionFileRow = {
  id: string
  product_name: string | null
  original_filename: string
  file_path: string
  file_size: number | null
}

export type SubmissionRow = {
  id: string
  project_id: string
  company_name: string
  trade: string | null
  poc_name: string
  poc_phone: string
  poc_email: string
  library_url: string | null
  notes: string | null
  status: string
}

export async function loadPendingSubmissions(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('sds_submissions')
    .select(
      'id, project_id, company_name, trade, poc_name, poc_phone, poc_email, library_url, notes, status, created_at, sds_submission_files ( id, product_name, original_filename, file_path, file_size )'
    )
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data || []
}

export async function approveSubmission(
  supabase: SupabaseClient,
  submissionId: string
): Promise<{ documents: number; libraryId: string | null }> {
  return publishSubmission(supabase, submissionId, 'approved')
}

export async function publishSubmission(
  supabase: SupabaseClient,
  submissionId: string,
  finalStatus: 'auto_published' | 'approved' = 'auto_published'
): Promise<{ documents: number; libraryId: string | null }> {
  const { data: rows, error } = await supabase
    .from('sds_submissions')
    .select(
      'id, project_id, company_name, trade, poc_name, poc_phone, poc_email, library_url, notes, status'
    )
    .eq('id', submissionId)
    .eq('project_id', PILOT_PROJECT_ID)
  if (error) throw new Error(error.message)
  if (!rows?.length) throw new Error('Submission not found')
  const sub = rows[0] as SubmissionRow
  if (sub.status === 'auto_published' || sub.status === 'approved') {
    return { documents: 0, libraryId: null }
  }
  if (sub.status !== 'draft' && sub.status !== 'pending') {
    throw new Error(`Submission is ${sub.status}, not publishable`)
  }

  const { data: files, error: fileErr } = await supabase
    .from('sds_submission_files')
    .select('id, product_name, original_filename, file_path, file_size')
    .eq('submission_id', sub.id)
  if (fileErr) throw new Error(fileErr.message)
  const fileRows = (files || []) as SubmissionFileRow[]

  const poc = {
    company: sub.company_name,
    poc_name: sub.poc_name,
    poc_phone: sub.poc_phone,
    poc_email: sub.poc_email,
  }

  let published = 0
  for (const file of fileRows) {
    const { data: blob, error: dlErr } = await supabase.storage
      .from(SDS_PENDING_BUCKET)
      .download(file.file_path)
    if (dlErr || !blob) throw new Error(`Could not read pending file ${file.original_filename}`)

    const docId = randomUUID()
    const productName =
      (file.product_name || '').trim() ||
      file.original_filename.replace(/\.pdf$/i, '') ||
      'SDS'
    const destPath = `${PILOT_PROJECT_ID}/${docId}_${slugProductName(productName)}.pdf`
    const buffer = Buffer.from(await blob.arrayBuffer())
    const { error: upErr } = await supabase.storage.from(SDS_BUCKET).upload(destPath, buffer, {
      contentType: 'application/pdf',
      upsert: false,
    })
    if (upErr) throw new Error(`Could not publish ${file.original_filename}`)

    const { data: doc, error: insErr } = await supabase
      .from('sds_documents')
      .insert({
        id: docId,
        project_id: PILOT_PROJECT_ID,
        product_name: productName,
        manufacturer: null,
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
      throw new Error(`Could not create SDS record for ${file.original_filename}`)
    }
    await supabase
      .from('sds_submission_files')
      .update({ published_document_id: doc.id })
      .eq('id', file.id)
    published += 1
  }

  let libraryId: string | null = null
  if (sub.library_url) {
    const name = libraryDisplayName(sub.company_name, sub.trade)
    const { data: existing } = await supabase
      .from('sds_libraries')
      .select('id')
      .eq('project_id', PILOT_PROJECT_ID)
      .eq('url', sub.library_url)
      .maybeSingle()

    if (existing?.id) {
      const { error: updErr } = await supabase
        .from('sds_libraries')
        .update({
          name,
          trade: sub.trade,
          ...poc,
          active: true,
        })
        .eq('id', existing.id)
      if (updErr) throw new Error(updErr.message)
      libraryId = existing.id
    } else {
      const { data: created, error: libErr } = await supabase
        .from('sds_libraries')
        .insert({
          project_id: PILOT_PROJECT_ID,
          name,
          trade: sub.trade,
          url: sub.library_url,
          ...poc,
          active: true,
        })
        .select('id')
        .single()
      if (libErr || !created) throw new Error(libErr?.message || 'Could not create library')
      libraryId = created.id
    }
  }

  const { error: closeErr } = await supabase
    .from('sds_submissions')
    .update({
      status: finalStatus,
      complete_token_hash: null,
      reviewed_at: new Date().toISOString(),
      approved_library_id: libraryId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sub.id)
    .in('status', ['draft', 'pending'])
  if (closeErr) throw new Error(closeErr.message)

  return { documents: published, libraryId }
}

export async function rejectSubmission(
  supabase: SupabaseClient,
  submissionId: string,
  note?: string | null
) {
  const { data: rows, error } = await supabase
    .from('sds_submissions')
    .select('id, status, project_id')
    .eq('id', submissionId)
    .eq('project_id', PILOT_PROJECT_ID)
  if (error) throw new Error(error.message)
  if (!rows?.length) throw new Error('Submission not found')
  if (rows[0].status !== 'pending') throw new Error(`Submission is ${rows[0].status}, not pending`)

  const { error: updErr } = await supabase
    .from('sds_submissions')
    .update({
      status: 'rejected',
      reviewed_at: new Date().toISOString(),
      review_note: note?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', submissionId)
    .eq('status', 'pending')
  if (updErr) throw new Error(updErr.message)
}

export async function loadPublishedDocuments(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('sds_documents')
    .select(
      'id, product_name, manufacturer, trade, company, poc_name, poc_phone, file_path, uploaded_at, active'
    )
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('active', true)
    .order('uploaded_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data || []
}

export async function loadPublishedLibraries(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('sds_libraries')
    .select('id, name, company, trade, url, poc_name, poc_phone, created_at, active')
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
  if (error) throw new Error(error.message)
  return data || []
}

export async function deactivateDocument(supabase: SupabaseClient, id: string) {
  const { data: rows, error } = await supabase
    .from('sds_documents')
    .select('id, product_name, active, project_id')
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (error) throw new Error(error.message)
  if (!rows?.length) throw new Error('SDS document not found')
  if (!rows[0].active) return
  const { error: updErr } = await supabase
    .from('sds_documents')
    .update({ active: false })
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (updErr) throw new Error(updErr.message)
}

export async function deactivateLibrary(supabase: SupabaseClient, id: string) {
  const { data: rows, error } = await supabase
    .from('sds_libraries')
    .select('id, name, active, project_id')
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (error) throw new Error(error.message)
  if (!rows?.length) throw new Error('SDS library not found')
  if (!rows[0].active) return
  const { error: updErr } = await supabase
    .from('sds_libraries')
    .update({ active: false })
    .eq('id', id)
    .eq('project_id', PILOT_PROJECT_ID)
  if (updErr) throw new Error(updErr.message)
}
