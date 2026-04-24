'use client'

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
    back: '← Back',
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
    back: '← Volver',
  },
}

export default function TOSClient() {
  const t = labels['en']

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
