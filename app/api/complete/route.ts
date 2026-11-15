export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { PILOT_PROJECT_ID } from '@/lib/project'

// POST /api/complete
//
// Worker just finished a weekly safety video and submitted their signature.
//
// This route:
//   1. Logs the completion to `video_completions`.
//   2. Schedules the NEXT weekly SMS by setting `next_sms_due_at = NOW() + 7 days`
//      on the worker's enrollment.
//
// It does NOT send an SMS inline and does NOT bump `current_week`. Those are
// owned exclusively by the weekly cron (Supabase Edge Function
// `send-weekly-pilot-safety`, scheduled via pg_cron). Sending inline would
// break the weekly cadence — workers could power through multiple videos in
// the same day. The cron picks up rows whose `next_sms_due_at <= NOW()`,
// looks up the Week N+1 video, sends the SMS, and atomically bumps
// `current_week` + `last_sms_sent_at` + `next_sms_due_at`.

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  const { week_number, language, worker_name, worker_phone, signature_data } = await request.json()
  const cleanPhone = worker_phone.replace(/\D/g, '')
  const e164Phone = cleanPhone.startsWith('1') ? `+${cleanPhone}` : `+1${cleanPhone}`

  // 1. Log completion
  await supabase.from('video_completions').insert({
    week_number,
    language,
    worker_name,
    worker_phone: e164Phone,
    signature_data,
    completed_at: new Date().toISOString(),
  })

  // 2. Schedule next weekly SMS — do NOT send inline, do NOT bump current_week.
  // The weekly cron (send-weekly-pilot-safety edge function) owns sending and
  // increments. We just tell it "this worker is due again in 7 days".
  const { data: enrollment } = await supabase
    .from('worker_enrollments')
    .select('id, current_week')
    .eq('phone', e164Phone)
    .eq('project_id', PILOT_PROJECT_ID)
    .maybeSingle()

  if (enrollment && week_number > 0 && enrollment.current_week < 26) {
    const nextSmsDue = new Date()
    nextSmsDue.setDate(nextSmsDue.getDate() + 7)

    await supabase
      .from('worker_enrollments')
      .update({ next_sms_due_at: nextSmsDue.toISOString() })
      .eq('id', enrollment.id)
  }

  return NextResponse.json({ success: true })
}
