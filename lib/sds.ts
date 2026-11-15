export const SDS_BUCKET = 'sds'

export const SUPERINTENDENT_PHONE_DISPLAY = '(865) 776-2076'
export const SUPERINTENDENT_PHONE_TEL = '+18657762076'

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
