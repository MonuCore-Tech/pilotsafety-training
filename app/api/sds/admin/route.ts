export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { randomUUID } from 'crypto'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { PILOT_PROJECT_ID } from '@/lib/project'
import { adminTokenOk, getProvidedAdminToken } from '@/lib/sds-admin'
import { SDS_BUCKET, isPdfFile, slugProductName } from '@/lib/sds'

const MAX_BYTES = 20 * 1024 * 1024

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_KEY
  if (!url || !key) throw new Error('Missing Supabase credentials')
  return createClient(url, key, { auth: { persistSession: false } })
}

export async function POST(request: NextRequest) {
  const provided = getProvidedAdminToken(request, request.nextUrl.searchParams)
  if (!adminTokenOk(provided)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ error: 'Expected multipart form data' }, { status: 400 })
  }

  const productName = String(form.get('product_name') || '').trim()
  const manufacturer = String(form.get('manufacturer') || '').trim() || null
  const trade = String(form.get('trade') || '').trim() || null
  const hazardNotes = String(form.get('hazard_notes') || '').trim() || null
  const file = form.get('file')

  if (!productName) {
    return NextResponse.json({ error: 'product_name is required' }, { status: 400 })
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'A PDF file is required' }, { status: 400 })
  }
  if (!isPdfFile(file)) {
    return NextResponse.json({ error: 'Only PDF files are accepted' }, { status: 400 })
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'PDF must be 20 MB or smaller' }, { status: 400 })
  }

  const id = randomUUID()
  const filePath = `${PILOT_PROJECT_ID}/${id}_${slugProductName(productName)}.pdf`
  const buffer = Buffer.from(await file.arrayBuffer())

  const supabase = serviceClient()
  const { error: uploadError } = await supabase.storage
    .from(SDS_BUCKET)
    .upload(filePath, buffer, {
      contentType: 'application/pdf',
      upsert: false,
    })
  if (uploadError) {
    return NextResponse.json({ error: 'File upload failed' }, { status: 500 })
  }

  const { data, error } = await supabase
    .from('sds_documents')
    .insert({
      id,
      project_id: PILOT_PROJECT_ID,
      product_name: productName,
      manufacturer,
      trade,
      hazard_notes: hazardNotes,
      file_path: filePath,
      active: true,
    })
    .select('id, product_name, file_path')
    .single()

  if (error || !data) {
    await supabase.storage.from(SDS_BUCKET).remove([filePath])
    return NextResponse.json({ error: 'Could not save SDS record' }, { status: 500 })
  }

  return NextResponse.json({
    success: true,
    id: data.id,
    product_name: data.product_name,
    file_path: data.file_path,
  })
}
