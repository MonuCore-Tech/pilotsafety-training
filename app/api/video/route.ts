import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  // Create client INSIDE handler — only runs at request time, not build time
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  const { searchParams } = new URL(request.url)
  const weekParam = searchParams.get('week') || '0'
  let week: number
  if (weekParam.toLowerCase() === 'intro') {
    week = 0
  } else if (weekParam.toUpperCase().startsWith('W')) {
    week = parseInt(weekParam.slice(1), 10) || 0
  } else {
    week = parseInt(weekParam, 10) || 0
  }
  const lang = searchParams.get('lang') || 'en'

  if (!['en', 'es'].includes(lang)) {
    return NextResponse.json({ error: 'Invalid language' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('heygen_videos')
    .select('youtube_video_id, title')
    .eq('week_number', week)
    .eq('language', lang)
    .eq('is_safety_video', true)
    .limit(1)
    .single()

  if (error || !data) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  return NextResponse.json(data)
}
