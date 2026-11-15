export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { adminTokenOk, getProvidedAdminToken } from '@/lib/sds-admin'
import {
  approveSubmission,
  deactivateDocument,
  deactivateLibrary,
  rejectSubmission,
} from '@/lib/sds-review'
import { sdsServiceClient } from '@/lib/sds-server'

export async function POST(request: NextRequest) {
  const provided = getProvidedAdminToken(request, request.nextUrl.searchParams)
  if (!adminTokenOk(provided)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Expected JSON' }, { status: 400 })
  }

  const id = String(body.id || '').trim()
  const action = String(body.action || '').trim()
  const note = body.note != null ? String(body.note) : null
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: 'A submission id is required' }, { status: 400 })
  }

  const supabase = sdsServiceClient()
  try {
    if (action === 'approve') {
      const result = await approveSubmission(supabase, id)
      return NextResponse.json({ ok: true, action, ...result })
    }
    if (action === 'reject') {
      await rejectSubmission(supabase, id, note)
      return NextResponse.json({ ok: true, action })
    }
    if (action === 'deactivate-document' || action === 'remove-document') {
      await deactivateDocument(supabase, id)
      return NextResponse.json({ ok: true, action })
    }
    if (action === 'deactivate-library' || action === 'remove-library') {
      await deactivateLibrary(supabase, id)
      return NextResponse.json({ ok: true, action })
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Action failed'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
