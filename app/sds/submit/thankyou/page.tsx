export const dynamic = 'force-dynamic'

import Link from 'next/link'
import PilotHeader from '../../../components/PilotHeader'
import { PILOT_PROJECT_LABEL } from '@/lib/project'

type PageProps = {
  searchParams: { lang?: string }
}

const copy = {
  en: {
    subtitle: 'SDS Submission',
    heading: 'Thank you',
    body: (label: string) =>
      `Your SDS submission for ${label} has been received and is pending review by the Superintendent. Approved sheets and libraries will appear on the jobsite SDS page.`,
    back: 'Back to the SDS page',
  },
  es: {
    subtitle: 'Envío de SDS',
    heading: 'Gracias',
    body: (label: string) =>
      `Su envío de SDS para ${label} se recibió y está pendiente de revisión por el Superintendente. Las hojas y bibliotecas aprobadas aparecerán en la página SDS del sitio.`,
    back: 'Volver a la página SDS',
  },
}

export default function SdsSubmitThankYouPage({ searchParams }: PageProps) {
  const lang = searchParams.lang === 'es' ? 'es' : 'en'
  const t = copy[lang]
  const backHref = lang === 'es' ? '/sds?lang=es' : '/sds'

  return (
    <div className="app-container">
      <PilotHeader subtitle={t.subtitle} />
      <div className="success-screen">
        <div className="checkmark">
          <svg fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#1A1A1A', marginBottom: '16px' }}>
          {t.heading}
        </h1>
        <p style={{ fontSize: '16px', color: '#444', lineHeight: 1.6, maxWidth: '360px', marginBottom: '28px' }}>
          {t.body(PILOT_PROJECT_LABEL)}
        </p>
        <Link
          href={backHref}
          style={{
            display: 'inline-block',
            padding: '14px 24px',
            minHeight: '56px',
            background: '#CC0000',
            color: '#fff',
            fontWeight: 700,
            fontSize: '16px',
            textDecoration: 'none',
            borderRadius: '8px',
            lineHeight: '28px',
          }}
        >
          {t.back}
        </Link>
      </div>
    </div>
  )
}
