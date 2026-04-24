'use client'

import PilotHeader from '../components/PilotHeader'

const labels = {
  en: {
    heading: 'Privacy Policy',
    body: [
      'Your personal information (name and phone number) is collected solely for the purpose of tracking your completion of the Pilot Flying J Safety Training Program.',
      'This information is not sold, shared with third parties, or used for marketing purposes.',
      'Your training records may be shared with Pilot Flying J project management for compliance verification.',
    ],
    back: '← Back',
  },
  es: {
    heading: 'Política de Privacidad',
    body: [
      'Su información personal (nombre y número de teléfono) se recopila únicamente con el propósito de rastrear su finalización del Programa de Entrenamiento de Seguridad de Pilot Flying J.',
      'Esta información no se vende, comparte con terceros, ni se utiliza con fines de marketing.',
      'Sus registros de capacitación pueden compartirse con la gerencia del proyecto de Pilot Flying J para verificación de cumplimiento.',
    ],
    back: '← Volver',
  },
}

export default function PrivacyClient() {
  const t = labels['en']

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

        <button
          type="button"
          onClick={() => window.history.back()}
          style={{ fontSize: '15px', color: '#CC0000', fontWeight: '600', background: 'none', border: 'none', cursor: 'pointer', padding: '0' }}
        >
          {t.back}
        </button>
      </div>
    </div>
  )
}
