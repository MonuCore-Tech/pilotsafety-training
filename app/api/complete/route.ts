export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  const { week_number, language, worker_name, worker_phone, signature_data } = await request.json()
  const cleanPhone = worker_phone.replace(/\D/g, '')
  const e164Phone = cleanPhone.startsWith('1') ? `+${cleanPhone}` : `+1${cleanPhone}`

  // Log completion
  await supabase.from('video_completions').insert({
    week_number,
    language,
    worker_name,
    worker_phone: e164Phone,
    signature_data,
    completed_at: new Date().toISOString(),
  })

  // Get enrollment
  const { data: enrollment } = await supabase
    .from('worker_enrollments')
    .select('id, current_week, language')
    .eq('phone', e164Phone)
    .maybeSingle()

  if (enrollment && week_number > 0) {
    const nextWeek = week_number + 1
    const nextSmsDue = new Date()
    nextSmsDue.setDate(nextSmsDue.getDate() + 7)

    if (nextWeek <= 26) {
      await supabase.from('worker_enrollments').update({
        current_week: nextWeek,
        last_sms_sent_at: new Date().toISOString(),
        next_sms_due_at: nextSmsDue.toISOString(),
      }).eq('id', enrollment.id)

      const firstName = worker_name.split(' ')[0]
      const weekStr = `W${String(nextWeek).padStart(2, '0')}`
      const weekMsg = language === 'es'
        ? `Hola ${firstName}, tu video Semana ${nextWeek} está listo: https://pilotsafety.training/watch?week=${weekStr}&lang=es&name=${encodeURIComponent(worker_name)}&phone=${encodeURIComponent(e164Phone)} Responde STOP para cancelar.`
        : `Hi ${firstName}, your Week ${nextWeek} safety video is ready: https://pilotsafety.training/watch?week=${weekStr}&lang=en&name=${encodeURIComponent(worker_name)}&phone=${encodeURIComponent(e164Phone)} Reply STOP to unsubscribe.`
      await sendSMS(e164Phone, weekMsg)
    } else {
      await supabase.from('worker_enrollments').update({
        current_week: 27,
        last_sms_sent_at: new Date().toISOString(),
        next_sms_due_at: null,
      }).eq('id', enrollment.id)

      const firstName = worker_name.split(' ')[0]
      const completionMsg = language === 'es'
        ? `¡Felicitaciones ${firstName}! Has completado el programa de seguridad Pilot Flying J. ¡Excelente trabajo!`
        : `Congratulations ${firstName}! You have completed the Pilot Flying J Safety Training Program. Great work!`
      await sendSMS(e164Phone, completionMsg)
    }
  }

  return NextResponse.json({ success: true })
}

async function sendSMS(toPhone: string, message: string) {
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

    // First find contact by phone to get contactId
    const searchRes = await fetch(
      `https://services.leadconnectorhq.com/contacts/?locationId=${locationId}&query=${encodeURIComponent(toPhone.replace(/\D/g, ''))}`,
      {
        headers: {
          Authorization: `Bearer ${pitKey}`,
          Version: '2021-07-28',
        },
      }
    )
    const searchData = await searchRes.json()
    const contact = searchData.contacts?.[0]
    if (!contact) {
      console.error('GHL contact not found for phone:', toPhone)
      return
    }

    // Send SMS via conversations API
    await fetch('https://services.leadconnectorhq.com/conversations/messages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${pitKey}`,
        Version: '2021-07-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'SMS',
        contactId: contact.id,
        fromNumber,
        toNumber: toPhone,
        message,
      }),
    })
  }
}
