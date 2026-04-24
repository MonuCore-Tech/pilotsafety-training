import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const GHL_BASE = 'https://services.leadconnectorhq.com'

export async function POST(request: NextRequest) {
  const GHL_HEADERS = {
    Authorization: `Bearer ${process.env.GHL_PIT_KEY}`,
    Version: '2021-07-28',
    'Content-Type': 'application/json',
  }

  try {
    const body = await request.json()
    const { firstName, lastName, phone, language } = body

    if (!firstName || !lastName || !phone) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Format phone to E.164
    const rawPhone = phone.replace(/\D/g, '')
    const e164Phone = `+1${rawPhone}`

    // Upsert GHL contact
    const upsertRes = await fetch(`${GHL_BASE}/contacts/upsert`, {
      method: 'POST',
      headers: GHL_HEADERS,
      body: JSON.stringify({
        locationId: process.env.GHL_LOCATION_ID,
        firstName,
        lastName,
        phone: e164Phone,
        tags: ['pilot-safety-enrolled'],
      }),
    })

    const upsertData = await upsertRes.json()

    if (!upsertRes.ok) {
      console.error('GHL upsert error:', upsertData)
      return NextResponse.json({ error: 'Failed to create contact' }, { status: 500 })
    }

    const contactId = upsertData.contact?.id
    if (!contactId) {
      return NextResponse.json({ error: 'No contact ID returned' }, { status: 500 })
    }

    // Enroll in workflow
    try {
      await fetch(
        `${GHL_BASE}/contacts/${contactId}/workflow/${process.env.GHL_WORKFLOW_ID}`,
        {
          method: 'POST',
          headers: GHL_HEADERS,
          body: JSON.stringify({ eventStartTime: new Date().toISOString() }),
        }
      )
    } catch (workflowErr) {
      console.error('Workflow enrollment error (non-fatal):', workflowErr)
      // Non-fatal — contact was created, workflow enrollment failed
    }

    return NextResponse.json({ success: true, contactId })
  } catch (err) {
    console.error('Enroll API error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
