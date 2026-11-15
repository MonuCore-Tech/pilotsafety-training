import { timingSafeEqual } from 'crypto'

export function getProvidedAdminToken(
  request: Request,
  searchParams?: URLSearchParams
): string | null {
  const header =
    request.headers.get('x-sds-admin-token') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
    null
  if (header) return header
  const cookie = request.headers.get('cookie') || ''
  const cookieMatch = cookie.match(/(?:^|;\s*)sds_admin_token=([^;]+)/)
  if (cookieMatch) return decodeURIComponent(cookieMatch[1])
  if (searchParams?.get('token')) return searchParams.get('token')
  return null
}

export function adminTokenOk(provided: string | null | undefined): boolean {
  const expected = process.env.SDS_ADMIN_TOKEN
  if (!expected || !provided) return false
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
