'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import PilotHeader from '../components/PilotHeader'

const SignatureCanvas = dynamic(() => import('../components/SignatureCanvas'), { ssr: false })

interface VideoData {
  youtube_video_id: string
  title: string
}

const labels = {
  en: {
    badge: 'Introduction',
    nameLabel: 'Full Name',
    signatureLabel: 'Signature (Draw with finger)',
    checkboxLabel: 'I acknowledge I have watched the Pilot Flying J Safety Training introduction.',
    submitBtn: 'Submit & Continue',
    submitting: 'Submitting...',
    signRequired: 'Please sign before submitting.',
    checkRequired: 'Please check the confirmation box.',
    videoNotFound: 'Video not found for this week.',
  },
  es: {
    badge: 'Introducción',
    nameLabel: 'Nombre Completo',
    signatureLabel: 'Firma (Dibuje con el dedo)',
    checkboxLabel: 'Reconozco que he visto la introducción al Entrenamiento de Seguridad de Pilot Flying J.',
    submitBtn: 'Enviar y Continuar',
    submitting: 'Enviando...',
    signRequired: 'Por favor firme para continuar.',
    checkRequired: 'Por favor marque la casilla de confirmación.',
    videoNotFound: 'Video no encontrado para esta semana.',
  },
}

export default function IntroClient() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const lang = (searchParams.get('lang') || 'en') as 'en' | 'es'
  const nameParam = searchParams.get('name') || ''
  const phoneParam = searchParams.get('phone') || ''

  const t = labels[lang]

  const [video, setVideo] = useState<VideoData | null>(null)
  const [videoLoading, setVideoLoading] = useState(true)
  const [videoError, setVideoError] = useState('')
  const [workerName, setWorkerName] = useState(decodeURIComponent(nameParam))
  const [signatureData, setSignatureData] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function fetchVideo() {
      try {
        const res = await fetch(`/api/video?week=0&lang=${lang}`)
        const data = await res.json()
        if (!res.ok || !data.youtube_video_id) {
          setVideoError(t.videoNotFound)
        } else {
          setVideo(data)
        }
      } catch {
        setVideoError(t.videoNotFound)
      } finally {
        setVideoLoading(false)
      }
    }
    fetchVideo()
  }, [lang, t.videoNotFound])

  const handleSignatureChange = useCallback((dataUrl: string | null) => {
    setSignatureData(dataUrl)
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')

    if (!signatureData) {
      setFormError(t.signRequired)
      return
    }
    if (!checked) {
      setFormError(t.checkRequired)
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          week_number: 0,
          language: lang,
          worker_name: workerName,
          worker_phone: phoneParam,
          signature_data: signatureData,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Submission failed')

      const encodedName = encodeURIComponent(workerName)
      router.push(`/jsa?lang=${lang}&name=${encodedName}&phone=${phoneParam}`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed. Please try again.'
      setFormError(msg)
      setSubmitting(false)
    }
  }

  return (
    <div className="app-container">
      <PilotHeader />

      {/* Badge */}
      <div style={{ padding: '16px 20px 0', borderBottom: '1px solid #f0f0f0' }}>
        <div className="week-badge">{t.badge}</div>
        <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#1A1A1A', margin: '4px 0 12px', lineHeight: 1.3 }}>
          {lang === 'es' ? 'Introducción al Programa de Seguridad' : 'Safety Program Introduction'}
        </h2>
      </div>

      {/* Video */}
      {videoLoading && (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: '#666' }}>
          {lang === 'es' ? 'Cargando video...' : 'Loading video...'}
        </div>
      )}
      {videoError && (
        <div style={{ padding: '20px' }}>
          <div className="error-banner">{videoError}</div>
        </div>
      )}
      {video && !videoError && (
        <div className="video-container">
          <iframe
            src={`https://www.youtube.com/embed/${video.youtube_video_id}?rel=0&modestbranding=1&playsinline=1`}
            title="Safety Training Introduction"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {/* Acknowledgment Form */}
      <form onSubmit={handleSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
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

        <div className="checkbox-wrapper">
          <input
            id="ack-check"
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
          <label htmlFor="ack-check">{t.checkboxLabel}</label>
        </div>

        {formError && (
          <div className="error-banner">{formError}</div>
        )}

        <button
          type="submit"
          className="btn-primary"
          disabled={submitting || videoLoading || !!videoError}
        >
          {submitting ? t.submitting : t.submitBtn}
        </button>
      </form>
    </div>
  )
}
