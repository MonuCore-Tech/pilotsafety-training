export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { PILOT_PROJECT_ID } from '@/lib/project'

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  const { worker_phone, worker_name, language } = await request.json()

  const cleanPhone = worker_phone.replace(/\D/g, '')
  const e164Phone = cleanPhone.startsWith('1') ? `+${cleanPhone}` : `+1${cleanPhone}`

  // Schedule W01 SMS for 7 days from now
  const nextSmsDue = new Date()
  nextSmsDue.setDate(nextSmsDue.getDate() + 7)

  // Scope by phone + current project so a returning #352 number does not
  // have its Fort Myers enrollment rewritten (or a due date re-armed).
  await supabase
    .from('worker_enrollments')
    .update({
      current_week: 0, // intro complete, W01 pending
      next_sms_due_at: nextSmsDue.toISOString(),
    })
    .eq('phone', e164Phone)
    .eq('project_id', PILOT_PROJECT_ID)

  // Send welcome/confirmation SMS
  const firstName = worker_name.split(' ')[0]
  const welcomeMsg = language === 'es'
    ? `¡Bienvenido ${firstName}! Tu inscripción al Programa de Seguridad Pilot Flying J está completa. Tu primer video de entrenamiento llegará en 7 días. ¡Mantente seguro!`
    : `Welcome ${firstName}! You're enrolled in the Pilot Flying J Safety Training Program. Your first training video will arrive in 7 days. Stay safe!`
  await sendSMS(e164Phone, worker_name, welcomeMsg)

  return NextResponse.json({ success: true })
}

async function sendSMS(toPhone: string, name: string, message: string) {
  const provider = process.env.SMS_PROVIDER || 'ghl'

  if (provider === 'twilio') {
    // Twilio path (for when A2P clears)
    const accountSid = process.env.TWILIO_ACCOUNT_SID!
    const authToken = process.env.TWILIO_AUTH_TOKEN!
    const from = process.env.TWILIO_SAFETY_NUMBER!
    await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: toPhone, From: from, Body: message }).toString(),
    })
  } else {
    // GHL path — use verified Safety Series number
    const pitKey = process.env.GHL_PIT_KEY!
    const locationId = process.env.GHL_LOCATION_ID!
    const fromNumber = '+18654320930' // Safety Series — A2P verified
    const GHL_API_BASE = 'https://services.leadconnectorhq.com'
    const ghlHeaders = {
      Authorization: `Bearer ${pitKey}`,
      'Content-Type': 'application/json',
      Version: '2021-07-28',
    }

    // Find or create GHL contact
    let contactId: string | null = null
    const q = toPhone.replace(/\D/g, '')
    const searchRes = await fetch(
      `${GHL_API_BASE}/contacts/?locationId=${locationId}&query=${encodeURIComponent(q)}`,
      { headers: ghlHeaders }
    )
    if (searchRes.ok) {
      const searchData = await searchRes.json()
      contactId = searchData.contacts?.[0]?.id ?? null
    }

    if (!contactId) {
      const createRes = await fetch(`${GHL_API_BASE}/contacts/`, {
        method: 'POST',
        headers: ghlHeaders,
        body: JSON.stringify({ locationId, phone: toPhone, name }),
      })
      const createData = await createRes.json()
      if (createRes.ok && createData?.contact?.id) {
        contactId = createData.contact.id
      } else if (createData?.meta?.contactId) {
        // GHL returns 400 with meta.contactId when phone already exists
        contactId = createData.meta.contactId
      } else {
        console.error('GHL contact create failed:', createRes.status, JSON.stringify(createData))
        return
      }
    }

    // Send SMS via conversations API
    await fetch(`${GHL_API_BASE}/conversations/messages`, {
      method: 'POST',
      headers: ghlHeaders,
      body: JSON.stringify({
        type: 'SMS',
        contactId,
        fromNumber,
        toNumber: toPhone,
        message,
      }),
    })
  }
}
