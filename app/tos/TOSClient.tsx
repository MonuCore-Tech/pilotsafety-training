'use client'

import { useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import PilotHeader from '../components/PilotHeader'

const labels = {
  en: {
    heading: 'Terms of Service',
    intro: 'By participating in the Pilot Flying J Safety Training Program, you agree to:',
    bullets: [
      'Watch all assigned safety training videos in full',
      'Complete acknowledgment forms honestly',
      'Apply the safety knowledge gained on the jobsite',
      'Notify your supervisor of any safety concerns',
    ],
    footer: 'This program is mandatory for all workers on Pilot Flying J construction projects. Completion records are maintained for compliance purposes.',
    checkboxLabel: 'I agree to the Terms of Service',
    continueBtn: 'Continue',
    checkRequired: 'Please agree to the Terms of Service to continue.',
  },
  es: {
    heading: 'Términos de Servicio',
    intro: 'Al participar en el Programa de Entrenamiento de Seguridad de Pilot Flying J, usted acepta:',
    bullets: [
      'Ver todos los videos de capacitación de seguridad asignados en su totalidad',
      'Completar los formularios de reconocimiento con honestidad',
      'Aplicar el conocimiento de seguridad adquirido en el lugar de trabajo',
      'Notificar a su supervisor sobre cualquier preocupación de seguridad',
    ],
    footer: 'Este programa es obligatorio para todos los trabajadores en proyectos de construcción de Pilot Flying J. Los registros de finalización se mantienen con fines de cumplimiento.',
    checkboxLabel: 'Acepto los Términos de Servicio',
    continueBtn: 'Continuar',
    checkRequired: 'Por favor acepte los Términos de Servicio para continuar.',
  },
}

export default function TOSClient() {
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
    router.push(`/thankyou?lang=${lang}&name=${nameParam}&phone=${phoneParam}`)
  }

  return (
    <div className="app-container">
      <PilotHeader />

      <div style={{ padding: '24px 20px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: '800', color: '#1A1A1A', marginBottom: '20px', lineHeight: 1.3 }}>
          {t.heading}
        </h1>

        <div style={{ background: '#f9f9f9', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '20px', marginBottom: '24px' }}>
          <p style={{ fontSize: '15px', color: '#444', lineHeight: 1.6, marginBottom: '12px' }}>
            {t.intro}
          </p>
          <ul style={{ paddingLeft: '20px', margin: '0 0 12px' }}>
            {t.bullets.map((bullet, i) => (
              <li key={i} style={{ fontSize: '15px', color: '#444', lineHeight: 1.6, marginBottom: '6px' }}>
                {bullet}
              </li>
            ))}
          </ul>
          <p style={{ fontSize: '15px', color: '#444', lineHeight: 1.6, marginBottom: '0' }}>
            {t.footer}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="checkbox-wrapper">
            <input
              id="tos-check"
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <label htmlFor="tos-check">{t.checkboxLabel}</label>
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
