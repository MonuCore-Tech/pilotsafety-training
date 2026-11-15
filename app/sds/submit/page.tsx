export const dynamic = 'force-dynamic'

import SubmitClient from './SubmitClient'

type PageProps = {
  searchParams: { lang?: string }
}

export default function SdsSubmitPage({ searchParams }: PageProps) {
  const lang = searchParams.lang === 'es' ? 'es' : 'en'
  return <SubmitClient lang={lang} />
}
