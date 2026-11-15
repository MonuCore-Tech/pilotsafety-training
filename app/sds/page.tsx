export const dynamic = 'force-dynamic'

import { createClient } from '@supabase/supabase-js'
import { PILOT_PROJECT_ID } from '@/lib/project'
import { sdsPublicUrl, type SdsDocument } from '@/lib/sds'
import SdsClient from './SdsClient'

type PageProps = {
  searchParams: { lang?: string }
}

async function loadDocuments(): Promise<SdsDocument[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) return []

  // Anon key + RLS: only active rows for the current project are visible.
  const supabase = createClient(url, anon, { auth: { persistSession: false } })
  const { data, error } = await supabase
    .from('sds_documents')
    .select(
      'id, project_id, product_name, manufacturer, trade, hazard_notes, file_path, uploaded_at, active'
    )
    .eq('project_id', PILOT_PROJECT_ID)
    .eq('active', true)
    .order('product_name', { ascending: true })

  if (error || !data) return []
  return data as SdsDocument[]
}

export default async function SdsPage({ searchParams }: PageProps) {
  const lang = searchParams.lang === 'es' ? 'es' : 'en'
  const documents = await loadDocuments()
  const items = documents.map((doc) => ({
    id: doc.id,
    productName: doc.product_name,
    manufacturer: doc.manufacturer,
    trade: doc.trade,
    hazardNotes: doc.hazard_notes,
    url: sdsPublicUrl(doc.file_path),
  }))

  return <SdsClient lang={lang} items={items} />
}
