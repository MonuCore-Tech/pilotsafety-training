export const dynamic = 'force-dynamic'

import { createClient } from '@supabase/supabase-js'
import { PILOT_PROJECT_ID } from '@/lib/project'
import { sdsPublicUrl, type SdsDocument, type SdsLibrary } from '@/lib/sds'
import SdsClient from './SdsClient'

type PageProps = {
  searchParams: { lang?: string }
}

function supabaseAnon() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) return null
  return createClient(url, anon, { auth: { persistSession: false } })
}

async function loadDocuments(): Promise<SdsDocument[]> {
  const supabase = supabaseAnon()
  if (!supabase) return []
  const { data, error } = await supabase
    .from('sds_documents')
    .select(
      'id, project_id, product_name, manufacturer, trade, hazard_notes, file_path, uploaded_at, active, company, poc_name, poc_phone, poc_email'
    )
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('active', true)
    .order('product_name', { ascending: true })

  if (error || !data) return []
  return data as SdsDocument[]
}

async function loadLibraries(): Promise<SdsLibrary[]> {
  const supabase = supabaseAnon()
  if (!supabase) return []
  const { data, error } = await supabase
    .from('sds_libraries')
    .select(
      'id, project_id, name, company, trade, url, poc_name, poc_phone, poc_email, sort_order, created_at, active'
    )
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })

  if (error || !data) return []
  return data as SdsLibrary[]
}

function pocOf(row: {
  company?: string | null
  poc_name?: string | null
  poc_phone?: string | null
}) {
  return {
    company: row.company || null,
    pocName: row.poc_name || null,
    pocPhone: row.poc_phone || null,
  }
}

export default async function SdsPage({ searchParams }: PageProps) {
  const lang = searchParams.lang === 'es' ? 'es' : 'en'
  const [documents, libraries] = await Promise.all([loadDocuments(), loadLibraries()])
  const items = documents.map((doc) => ({
    id: doc.id,
    productName: doc.product_name,
    manufacturer: doc.manufacturer,
    trade: doc.trade,
    hazardNotes: doc.hazard_notes,
    url: sdsPublicUrl(doc.file_path),
    ...pocOf(doc),
  }))
  const libraryItems = libraries.map((lib) => ({
    id: lib.id,
    name: lib.name,
    trade: lib.trade,
    url: lib.url,
    ...pocOf(lib),
  }))

  return <SdsClient lang={lang} items={items} libraries={libraryItems} />
}
