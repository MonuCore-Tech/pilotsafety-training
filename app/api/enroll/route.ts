export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

// Prefer env so the site can be retargeted without a code change.
// Fallback is #1357 Plant City so a production deploy works even before
// PILOT_PROJECT_ID is set in Vercel. Never fall back to #352 Fort Myers.
const PROJECT_ID =
  process.env.PILOT_PROJECT_ID ?? 'aca2f684-b09f-4c6a-b884-acdfe77c9751'
const ORG_ID =
  process.env.PILOT_ORGANIZATION_ID ?? '94cd13db-ba95-4def-9196-27d186097448'

// Returns +1XXXXXXXXXX or null. Accepts a leading country-code 1; rejects
// anything that isn't a full 10-digit US number (area code can't start 0/1).
function normalizePhone(raw: unknown): string | null {
  let digits = String(raw ?? '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  if (digits.length !== 10 || !/^[2-9]/.test(digits)) return null
  return `+1${digits}`
}

// Workers who texted STOP (or whose number GHL blocked after delivery
// failures) have dndSettings.SMS set on their GHL contact — sends to them
// fail until they text START. Never blocks enrollment; failures = not blocked.
async function isSmsBlocked(e164Phone: string): Promise<boolean> {
  const pitKey = process.env.GHL_PIT_KEY
  const locationId = process.env.GHL_LOCATION_ID
  if (!pitKey || !locationId) return false
  try {
    const res = await fetch(
      `https://services.leadconnectorhq.com/contacts/?locationId=${locationId}&query=${e164Phone.replace(/\D/g, '')}`,
      { headers: { Authorization: `Bearer ${pitKey}`, Version: '2021-07-28' } }
    )
    if (!res.ok) return false
    const data = await res.json()
    const status = data?.contacts?.[0]?.dndSettings?.SMS?.status
    return status === 'active' || status === 'permanent'
  } catch {
    return false
  }
}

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
  const e164Phone = normalizePhone(phone)
  if (!e164Phone) {
    return NextResponse.json({ error: 'invalid_phone' }, { status: 400 })
  }
  const smsBlocked = await isSmsBlocked(e164Phone)

  // Look up by phone *and* current project. A #352 (or other site) row with
  // the same phone must not be reused — #1357 starts fresh. There is no
  // unique constraint on phone, so a returning #352 worker gets a new
  // #1357 enrollment and the old row stays on #352, opted out.
  const { data: existing } = await supabase
    .from('worker_enrollments')
    .select('id')
    .eq('phone', e164Phone)
    .eq('project_id', PROJECT_ID)
    .maybeSingle()

  if (existing) {
    // Re-enrollment on this same project: reset progress and clear opt-out
    // so weekly texts can start again after they complete JSA.
    await supabase.from('worker_enrollments').update({
      name,
      company: companyValue,
      language,
      organization_id: ORG_ID,
      project_id: PROJECT_ID,
      current_week: 0,
      jsa_signed: false,
      jsa_signature_url: null,
      jsa_signed_at: null,
      enrolled_at: new Date().toISOString(),
      next_sms_due_at: null,
      sms_opted_out_at: null,
    }).eq('id', existing.id)
    return NextResponse.json({ success: true, enrollmentId: existing.id, smsBlocked })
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
  return NextResponse.json({ success: true, enrollmentId: data.id, smsBlocked })
}
