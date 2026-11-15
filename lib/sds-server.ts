import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export function sdsServiceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_KEY
  if (!url || !key) throw new Error('Missing Supabase credentials')
  return createClient(url, key, { auth: { persistSession: false } })
}

export function hashToken(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function newCompleteToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString('hex')
  return { raw, hash: hashToken(raw) }
}

export function tokenMatches(raw: string | null | undefined, hash: string | null): boolean {
  if (!raw || !hash) return false
  const a = Buffer.from(hashToken(raw))
  const b = Buffer.from(hash)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for') || ''
  const first = forwarded.split(',')[0].trim()
  return first || request.headers.get('x-real-ip') || '0.0.0.0'
}

export function hashIp(ip: string): string {
  const salt = process.env.SDS_ADMIN_TOKEN || 'pilotsafety-sds'
  return hashToken(`${salt}:sds-submit:${ip}`)
}
