'use client'

import { useState, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import PilotHeader from '../components/PilotHeader'

const SignatureCanvas = dynamic(() => import('../components/SignatureCanvas'), { ssr: false })

const labels = {
  en: {
    heading: 'Job Safety Analysis',
    subheading: 'Review the Pilot Flying J Job Safety Analysis document before signing.',
    viewDoc: 'View full document ↗',
    checkboxLabel: 'I have reviewed the Pilot Flying J Job Safety Analysis and agree to comply with all safety requirements.',
    nameLabel: 'Full Name',
    signatureLabel: 'Signature (Draw with finger)',
    submitBtn: 'Sign JSA',
    submitting: 'Signing...',
    signRequired: 'Please sign before submitting.',
    checkRequired: 'Please check the confirmation box.',
    nameRequired: 'Please enter your full name.',
  },
  es: {
    heading: 'Análisis de Seguridad Laboral',
    subheading: 'Revise el documento de Análisis de Seguridad Laboral de Pilot Flying J antes de firmar.',
    viewDoc: 'Ver documento completo ↗',
    checkboxLabel: 'He revisado el Análisis de Seguridad Laboral de Pilot Flying J y acepto cumplir con todos los requisitos de seguridad.',
    nameLabel: 'Nombre Completo',
    signatureLabel: 'Firma (Dibuje con el dedo)',
    submitBtn: 'Firmar JSA',
    submitting: 'Firmando...',
    signRequired: 'Por favor firme para continuar.',
    checkRequired: 'Por favor marque la casilla de confirmación.',
    nameRequired: 'Por favor ingrese su nombre completo.',
  },
}

const JSA_PDF_URL = 'https://ueoqqioqfqarzubdqxhw.supabase.co/storage/v1/object/public/safety-documents/jsa/pilot-jsa.pdf'

export default function JSAClient() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const lang = (searchParams.get('lang') || 'en') as 'en' | 'es'
  const nameParam = searchParams.get('name') || ''
  const phoneParam = searchParams.get('phone') || ''

  const t = labels[lang]

  const [workerName, setWorkerName] = useState(decodeURIComponent(nameParam))
  const [signatureData, setSignatureData] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSignatureChange = useCallback((dataUrl: string | null) => {
    setSignatureData(dataUrl)
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')

    if (!workerName.trim()) {
      setFormError(t.nameRequired)
      return
    }
    if (!checked) {
      setFormError(t.checkRequired)
      return
    }
    if (!signatureData) {
      setFormError(t.signRequired)
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/jsa-sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          worker_name: workerName,
          worker_phone: phoneParam,
          language: lang,
          signature_data: signatureData,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Submission failed')

      const encodedName = encodeURIComponent(workerName)
      router.push(`/privacy?lang=${lang}&name=${encodedName}&phone=${phoneParam}`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed. Please try again.'
      setFormError(msg)
      setSubmitting(false)
    }
  }

  return (
    <div className="app-container">
      <PilotHeader />

      <div style={{ padding: '20px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: '800', color: '#1A1A1A', marginBottom: '8px', lineHeight: 1.3 }}>
          {t.heading}
        </h1>
        <p style={{ fontSize: '15px', color: '#666', marginBottom: '20px', lineHeight: 1.5 }}>
          {t.subheading}
        </p>

        {/* PDF Viewer */}
        <div style={{ marginBottom: '8px' }}>
          <iframe
            src={JSA_PDF_URL}
            width="100%"
            height="500px"
            style={{ border: '1px solid #ccc', borderRadius: '8px', display: 'block' }}
            title="Job Safety Analysis PDF"
          />
        </div>
        <div style={{ marginBottom: '24px', textAlign: 'right' }}>
          <a
            href={JSA_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: '14px', color: '#CC0000', fontWeight: '600', textDecoration: 'underline' }}
          >
            {t.viewDoc}
          </a>
        </div>

        {/* Signature Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="checkbox-wrapper">
            <input
              id="jsa-check"
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <label htmlFor="jsa-check">{t.checkboxLabel}</label>
          </div>

          <div>
            <label htmlFor="workerName">{t.nameLabel}</label>
            <input
              id="workerName"
              type="text"
              value={workerName}
              onChange={(e) => setWorkerName(e.target.value)}
              placeholder="Full Name"
              autoCapitalize="words"
              autoComplete="name"
            />
          </div>

          <div>
            <label style={{ marginBottom: '10px' }}>{t.signatureLabel}</label>
            <SignatureCanvas onSignatureChange={handleSignatureChange} />
          </div>

          {formError && (
            <div className="error-banner">{formError}</div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={submitting}
          >
            {submitting ? t.submitting : t.submitBtn}
          </button>
        </form>
      </div>
    </div>
  )
}
