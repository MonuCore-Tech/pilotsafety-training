'use client'

import { useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import PilotHeader from '../components/PilotHeader'

const labels = {
  en: {
    heading: "You're Enrolled!",
    body: (name: string) =>
      `Welcome to the Pilot Flying J Safety Training Program, ${name}! Your first training video will be sent to your phone within the next 7 days. Make sure to watch it and complete the acknowledgment when you receive it.`,
    watchAgain: 'Watch Intro Video Again',
  },
  es: {
    heading: '¡Estás Inscrito!',
    body: (name: string) =>
      `¡Bienvenido al Programa de Entrenamiento de Seguridad de Pilot Flying J, ${name}! Su primer video de capacitación será enviado a su teléfono dentro de los próximos 7 días. Asegúrese de verlo y completar el reconocimiento cuando lo reciba.`,
    watchAgain: 'Ver el Video de Introducción Nuevamente',
  },
}

export default function ThankYouClient() {
  const searchParams = useSearchParams()
  const lang = (searchParams.get('lang') || 'en') as 'en' | 'es'
  const nameParam = searchParams.get('name') || ''
  const phoneParam = searchParams.get('phone') || ''

  const workerName = decodeURIComponent(nameParam) || 'Worker'
  const firstName = workerName.split(' ')[0]
  const t = labels[lang]

  const calledRef = useRef(false)

  useEffect(() => {
    if (calledRef.current) return
    calledRef.current = true

    fetch('/api/enroll-complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        worker_phone: phoneParam,
        worker_name: workerName,
        language: lang,
      }),
    }).catch(() => {
      // silent — non-blocking
    })
  }, [phoneParam, workerName, lang])

  const introHref = `/intro?lang=${lang}&name=${nameParam}&phone=${phoneParam}`

  return (
    <div className="app-container">
      <PilotHeader />

      <div className="success-screen">
        <div className="checkmark">
          <svg fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h2 style={{ fontSize: '26px', fontWeight: '800', color: '#1A1A1A', marginBottom: '16px', lineHeight: 1.2 }}>
          {t.heading}
        </h2>

        <p style={{ fontSize: '16px', color: '#444', marginBottom: '32px', lineHeight: 1.6, maxWidth: '360px' }}>
          {t.body(firstName)}
        </p>

        <Link
          href={introHref}
          style={{
            display: 'inline-block',
            padding: '12px 24px',
            background: '#f5f5f5',
            border: '2px solid #CC0000',
            borderRadius: '8px',
            color: '#CC0000',
            fontWeight: '700',
            fontSize: '15px',
            textDecoration: 'none',
          }}
        >
          {t.watchAgain}
        </Link>
      </div>
    </div>
  )
}
