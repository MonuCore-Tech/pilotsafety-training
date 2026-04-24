'use client'

import { useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import PilotHeader from '../components/PilotHeader'

const labels = {
  en: {
    heading: 'Privacy Policy',
    body: [
      'Your personal information (name and phone number) is collected solely for the purpose of tracking your completion of the Pilot Flying J Safety Training Program.',
      'This information is not sold, shared with third parties, or used for marketing purposes.',
      'Your training records may be shared with Pilot Flying J project management for compliance verification.',
    ],
    checkboxLabel: 'I have read and agree to the Privacy Policy',
    continueBtn: 'Continue',
    checkRequired: 'Please agree to the Privacy Policy to continue.',
  },
  es: {
    heading: 'Política de Privacidad',
    body: [
      'Su información personal (nombre y número de teléfono) se recopila únicamente con el propósito de rastrear su finalización del Programa de Entrenamiento de Seguridad de Pilot Flying J.',
      'Esta información no se vende, comparte con terceros, ni se utiliza con fines de marketing.',
      'Sus registros de capacitación pueden compartirse con la gerencia del proyecto de Pilot Flying J para verificación de cumplimiento.',
    ],
    checkboxLabel: 'He leído y acepto la Política de Privacidad',
    continueBtn: 'Continuar',
    checkRequired: 'Por favor acepte la Política de Privacidad para continuar.',
  },
}

export default function PrivacyClient() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const lang = (searchParams.get('lang') || 'en') as 'en' | 'es'
  const nameParam = searchParams.get('name') || ''
  const phoneParam = searchParams.get('phone') || ''

  const t = labels[lang]

  const [checked, setChecked] = useState(false)
  const [formError, setFormError] = useState('')

  function handleContinue() {
    setFormError('')
    if (!checked) {
      setFormError(t.checkRequired)
      return
    }
    router.push(`/tos?lang=${lang}&name=${nameParam}&phone=${phoneParam}`)
  }

  return (
    <div className="app-container">
      <PilotHeader />

      <div style={{ padding: '24px 20px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: '800', color: '#1A1A1A', marginBottom: '20px', lineHeight: 1.3 }}>
          {t.heading}
        </h1>

        <div style={{ background: '#f9f9f9', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '20px', marginBottom: '24px' }}>
          {t.body.map((paragraph, i) => (
            <p key={i} style={{ fontSize: '15px', color: '#444', lineHeight: 1.6, marginBottom: i < t.body.length - 1 ? '12px' : '0' }}>
              {paragraph}
            </p>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="checkbox-wrapper">
            <input
              id="privacy-check"
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <label htmlFor="privacy-check">{t.checkboxLabel}</label>
          </div>

          {formError && (
            <div className="error-banner">{formError}</div>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={handleContinue}
          >
            {t.continueBtn}
          </button>
        </div>
      </div>
    </div>
  )
}
