import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const GHL_BASE = 'https://services.leadconnectorhq.com'

async function findContactByPhone(phone: string): Promise<string | null> {
  const GHL_HEADERS = {
    Authorization: `Bearer ${process.env.GHL_PIT_KEY}`,
    Version: '2021-07-28',
    'Content-Type': 'application/json',
  }
  try {
    const e164 = phone.startsWith('+') ? phone : `+1${phone.replace(/\D/g, '')}`
    const res = await fetch(
      `${GHL_BASE}/contacts/?locationId=${process.env.GHL_LOCATION_ID}&phone=${encodeURIComponent(e164)}`,
      { headers: GHL_HEADERS }
    )
    const data = await res.json()
    if (data.contacts && data.contacts.length > 0) {
      return data.contacts[0].id
    }
    return null
  } catch {
    return null
  }
}

async function addTagToContact(contactId: string, tag: string): Promise<void> {
  const GHL_HEADERS = {
    Authorization: `Bearer ${process.env.GHL_PIT_KEY}`,
    Version: '2021-07-28',
    'Content-Type': 'application/json',
  }
  await fetch(`${GHL_BASE}/contacts/${contactId}/tags`, {
    method: 'POST',
    headers: GHL_HEADERS,
    body: JSON.stringify({ tags: [tag] }),
  })
}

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

    // Find GHL contact
    const contactId = await findContactByPhone(worker_phone)

    // Insert to Supabase (gracefully handle if table doesn't exist)
    let insertError = null
    try {
      const { error } = await supabase
        .from('video_completions')
        .insert({
          week_number,
          language,
          worker_name,
          worker_phone,
          signature_data: signature_data || null,
          ip_address,
          ghl_contact_id: contactId,
        })
      insertError = error
    } catch (e) {
      console.error('Supabase insert error (table may not exist):', e)
    }

    if (insertError) {
      console.error('Supabase error:', insertError)
      // Don't fail the whole request — GHL tag is more important
    }

    // Add completion tag to GHL contact
    if (contactId) {
      const weekStr = week_number.toString().padStart(2, '0')
      const tag = `W${weekStr}-${language.toUpperCase()}-COMPLETE`
      await addTagToContact(contactId, tag)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Complete API error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
