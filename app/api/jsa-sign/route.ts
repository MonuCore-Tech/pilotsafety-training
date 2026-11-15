export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { PILOT_PROJECT_ID } from '@/lib/project'

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  const { worker_name, worker_phone, language, signature_data } = await request.json()

  const cleanPhone = worker_phone.replace(/\D/g, '')
  const e164Phone = cleanPhone.startsWith('1') ? `+${cleanPhone}` : `+1${cleanPhone}`

  // Upload signature to Supabase storage
  let signatureUrl = null
  if (signature_data) {
    const base64Data = signature_data.replace(/^data:image\/png;base64,/, '')
    const buffer = Buffer.from(base64Data, 'base64')
    const fileName = `jsa-signatures/${Date.now()}-${e164Phone.replace('+', '')}.png`

    const { data: uploadData } = await supabase.storage
      .from('safety-documents')
      .upload(fileName, buffer, { contentType: 'image/png' })

    if (uploadData) {
      signatureUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/safety-documents/${fileName}`
    }
  }

  // Scope by phone + current project so a returning #352 number does not
  // have its Fort Myers enrollment rewritten.
  await supabase
    .from('worker_enrollments')
    .update({
      jsa_signed: true,
      jsa_signature_url: signatureUrl,
      jsa_signed_at: new Date().toISOString(),
    })
    .eq('phone', e164Phone)
    .eq('project_id', PILOT_PROJECT_ID)

  return NextResponse.json({ success: true })
}
