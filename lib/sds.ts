export const SDS_BUCKET = 'sds'
export const SDS_PENDING_BUCKET = 'sds-pending'
export const MAX_SDS_BYTES = 20 * 1024 * 1024
export const MAX_SDS_FILES = 10

export const SUPERINTENDENT_PHONE_DISPLAY = '(865) 776-2076'
export const SUPERINTENDENT_PHONE_TEL = '+18657762076'

export type SdsPoc = {
  company: string | null
  pocName: string | null
  pocPhone: string | null
}

export type SdsDocument = {
  id: string
  project_id: string
  product_name: string
  manufacturer: string | null
  trade: string | null
  hazard_notes: string | null
  file_path: string
  uploaded_at: string
  active: boolean
  company: string | null
  poc_name: string | null
  poc_phone: string | null
  poc_email: string | null
}

export type SdsLibrary = {
  id: string
  project_id: string
  name: string
  company: string | null
  trade: string | null
  url: string
  poc_name: string | null
  poc_phone: string | null
  poc_email: string | null
  sort_order: number
  created_at: string
  active: boolean
}

export function sdsPublicUrl(filePath: string): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
  if (!base || !filePath) return ''
  return `${base}/storage/v1/object/public/${SDS_BUCKET}/${filePath}`
}

export function isPdfFile(file: { type?: string; name?: string }): boolean {
  const type = (file.type || '').toLowerCase()
  const name = (file.name || '').toLowerCase()
  return type === 'application/pdf' || name.endsWith('.pdf')
}

export function slugProductName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || 'sds'
}

export function formatUsPhone(raw: string): string | null {
  let digits = String(raw || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  if (digits.length !== 10 || !/^[2-9]/.test(digits)) return null
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim()) && raw.trim().length <= 200
}

export function normalizeHttpsUrl(raw: string): string | null {
  try {
    const parsed = new URL(String(raw).trim())
    if (parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function libraryDisplayName(company: string, trade?: string | null): string {
  const c = company.trim()
  const t = (trade || '').trim()
  return t ? `${c} — ${t} SDS Library` : `${c} SDS Library`
}
