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

      await sendWeekSMS(e164Phone, nextWeek, language, worker_name)
    } else {
      await supabase.from('worker_enrollments').update({
        current_week: 27,
        last_sms_sent_at: new Date().toISOString(),
        next_sms_due_at: null,
      }).eq('id', enrollment.id)
      await sendCompletionSMS(e164Phone, worker_name, language)
    }
  }

  return NextResponse.json({ success: true })
}

async function sendWeekSMS(phone: string, week: number, language: string, name: string) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID!
  const authToken = process.env.TWILIO_AUTH_TOKEN!
  const from = process.env.TWILIO_SAFETY_NUMBER!
  const firstName = name.split(' ')[0]
  const weekStr = `W${String(week).padStart(2, '0')}`

  const body = language === 'es'
    ? `Hola ${firstName}, tu video Semana ${week} está listo: https://pilotsafety.training/watch?week=${weekStr}&lang=es&name=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone)} Responde STOP para cancelar.`
    : `Hi ${firstName}, your Week ${week} safety video is ready: https://pilotsafety.training/watch?week=${weekStr}&lang=en&name=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone)} Reply STOP to unsubscribe.`

  await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: phone, From: from, Body: body }).toString(),
  })
}

async function sendCompletionSMS(phone: string, name: string, language: string) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID!
  const authToken = process.env.TWILIO_AUTH_TOKEN!
  const from = process.env.TWILIO_SAFETY_NUMBER!
  const firstName = name.split(' ')[0]

  const body = language === 'es'
    ? `¡Felicitaciones ${firstName}! Has completado el programa de seguridad Pilot Flying J. ¡Excelente trabajo!`
    : `Congratulations ${firstName}! You have completed the Pilot Flying J Safety Training Program. Great work!`

  await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: phone, From: from, Body: body }).toString(),
  })
}
