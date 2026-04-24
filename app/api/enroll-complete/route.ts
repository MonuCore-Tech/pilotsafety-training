export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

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

  await supabase
    .from('worker_enrollments')
    .update({
      current_week: 0, // intro complete, W01 pending
      next_sms_due_at: nextSmsDue.toISOString(),
    })
    .eq('phone', e164Phone)

  // Suppress unused variable warning
  void worker_name
  void language

  return NextResponse.json({ success: true })
}
