export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const PROJECT_ID = 'd941a7bf-dd9a-4896-976d-47f8ab477528'
const ORG_ID = '94cd13db-ba95-4def-9196-27d186097448'

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  const { firstName, lastName, company, phone, language } = await request.json()
  if (!firstName || !phone || !language) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const name = `${firstName} ${lastName}`.trim()
  const companyValue = typeof company === 'string' && company.trim() ? company.trim() : null
  const cleanPhone = phone.replace(/\D/g, '')
  const e164Phone = cleanPhone.startsWith('1') ? `+${cleanPhone}` : `+1${cleanPhone}`

  // Check if already enrolled
  const { data: existing } = await supabase
    .from('worker_enrollments')
    .select('id')
    .eq('phone', e164Phone)
    .maybeSingle()

  if (existing) {
    // Re-enrollment: reset progress
    await supabase.from('worker_enrollments').update({
      name,
      company: companyValue,
      language,
      current_week: 0,
      jsa_signed: false,
      jsa_signature_url: null,
      jsa_signed_at: null,
      enrolled_at: new Date().toISOString(),
      next_sms_due_at: null,
    }).eq('id', existing.id)
    return NextResponse.json({ success: true, enrollmentId: existing.id })
  }

  const { data, error } = await supabase.from('worker_enrollments').insert({
    name,
    company: companyValue,
    phone: e164Phone,
    language,
    project_id: PROJECT_ID,
    organization_id: ORG_ID,
    current_week: 0,
    enrolled_at: new Date().toISOString(),
  }).select('id').single()

  if (error) return NextResponse.json({ error: 'Enrollment failed' }, { status: 500 })
  return NextResponse.json({ success: true, enrollmentId: data.id })
}
