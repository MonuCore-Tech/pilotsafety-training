import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  // Create client INSIDE handler — only runs at request time, not build time
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  try {
    const body = await request.json()
    const { week_number, language, worker_name, worker_phone, signature_data } = body

    // Validate required fields
    if (typeof week_number !== 'number' || !language || !worker_name || !worker_phone) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (!['en', 'es'].includes(language)) {
      return NextResponse.json({ error: 'Invalid language' }, { status: 400 })
    }

    // Get IP address
    const ip_address = request.headers.get('x-forwarded-for')?.split(',')[0] ||
      request.headers.get('x-real-ip') || null

    // Insert to Supabase
    const { error: insertError } = await supabase
      .from('video_completions')
      .insert({
        week_number,
        language,
        worker_name,
        worker_phone,
        signature_data: signature_data || null,
        ip_address,
      })

    if (insertError) {
      console.error('Supabase error:', insertError)
      return NextResponse.json({ error: 'Failed to record completion' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Complete API error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
