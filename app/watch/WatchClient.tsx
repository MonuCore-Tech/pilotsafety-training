'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import PilotHeader from '../components/PilotHeader'

const SignatureCanvas = dynamic(() => import('../components/SignatureCanvas'), { ssr: false })

interface VideoData {
  youtube_video_id: string
  title: string
}

function parseWeekNumber(week: string): number {
  if (!week) return 0
  const upper = week.toUpperCase()
  if (upper === 'W00' || upper === 'INTRO') return 0
  const match = upper.match(/W(\d+)/)
  if (match) return parseInt(match[1], 10)
  const num = parseInt(week, 10)
  return isNaN(num) ? 0 : num
}

const WEEK_TITLES: Record<number, string> = {
  0: 'Safety Program Introduction',
  1: 'Aerial Lift Safety',
  2: 'Asbestos & Lead Awareness',
  3: 'Battery Tool Safety',
  4: 'Chemical Handling & Storage',
  5: 'Cold Stress & Hypothermia',
  6: 'Compressed Gas Safety',
  7: 'Confined Space Entry',
  8: 'Crane Safety & Spotting',
  9: 'Cutting & Grinding Hazards',
  10: 'Stretch, Flex & Ergonomics',
  11: 'Safe Driving & Backing',
  12: 'Electrical Cords & GFCIs',
  13: 'Emergency Evacuation Plan',
  14: 'Environmental Spill Response',
  15: 'Excavator & Trencher Safety',
  16: 'Eye & Face Protection',
  17: 'Eye & Face Protection',
  18: 'Fire Extinguisher Use',
  19: 'Environmental Spill Response',
  20: 'Forklift & Telehandler Safety',
  21: 'Hand & Power Tool Safety',
  22: 'Hazard Communication & SDS',
  23: 'Head, Foot & Hand PPE',
  24: 'Hearing Conservation',
  25: 'Heat Illness Prevention',
  26: 'Hot Work & Fire Watch',
}

function cleanTitle(title: string, weekNumber: number): string {
  const cleaned = title
    .replace(/^W\d+\s*[-–]\s*/i, '')          // strip "W01 - " or "W01 – " prefix
    .replace(/^Week\s+\d+\s*[-–]\s*/i, '')    // strip "Week 1 - " prefix
    .replace(/\s*[_(]*(EN|ES)[)_\s]*$/i, '')  // strip "(EN)", "_ EN (EN)", "(ES)" suffix
    .trim()

  // Fall back to hardcoded map if result is still a raw code or too short
  if (!cleaned || cleaned.length < 5 || /^W?\d+/i.test(cleaned)) {
    return WEEK_TITLES[weekNumber] || 'Safety Training'
  }
  return cleaned
}

const spanishLabels = {
  weekLabel: 'Semana',
  introLabel: 'Introducción',
  nameLabel: 'Nombre Completo',
  signatureLabel: 'Firma (Dibuje con el dedo)',
  checkboxLabel: 'He visto este video y entiendo la información de seguridad.',
  submitBtn: 'Enviar Reconocimiento',
  submitting: 'Enviando...',
  successTitle: '¡Reconocimiento Registrado!',
  successMsg: (name: string) => `¡Gracias ${name}! Tu reconocimiento ha sido registrado.`,
  errorTitle: 'Error al Enviar',
  signRequired: 'Por favor firme para continuar.',
  checkRequired: 'Por favor marque la casilla de confirmación.',
  videoNotFound: 'Video no encontrado para esta semana.',
}

const englishLabels = {
  weekLabel: 'Week',
  introLabel: 'Introduction',
  nameLabel: 'Full Name',
  signatureLabel: 'Signature (Draw with finger)',
  checkboxLabel: 'I have watched this video and understand the safety information.',
  submitBtn: 'Submit Acknowledgment',
  submitting: 'Submitting...',
  successTitle: 'Acknowledgment Recorded!',
  successMsg: (name: string) => `Thank you ${name}! Your acknowledgment has been recorded.`,
  errorTitle: 'Submission Error',
  signRequired: 'Please sign before submitting.',
  checkRequired: 'Please check the confirmation box.',
  videoNotFound: 'Video not found for this week.',
}

export default function WatchClient() {
  const searchParams = useSearchParams()

  const weekParam = searchParams.get('week') || 'W00'
  const lang = (searchParams.get('lang') || 'en') as 'en' | 'es'
  const nameParam = searchParams.get('name') || ''
  const phoneParam = searchParams.get('phone') || ''

  const weekNumber = parseWeekNumber(weekParam)
  const t = lang === 'es' ? spanishLabels : englishLabels

  const [video, setVideo] = useState<VideoData | null>(null)
  const [videoLoading, setVideoLoading] = useState(true)
  const [videoError, setVideoError] = useState('')

  const [workerName, setWorkerName] = useState(decodeURIComponent(nameParam))
  const [signatureData, setSignatureData] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [weekTitle, setWeekTitle] = useState('')

  useEffect(() => {
    async function fetchVideo() {
      try {
        const res = await fetch(`/api/video?week=${weekNumber}&lang=${lang}`)
        const data = await res.json()
        if (!res.ok || !data.youtube_video_id) {
          setVideoError(t.videoNotFound)
        } else {
          setVideo(data)
          setWeekTitle(cleanTitle(data.title || '', weekNumber))
        }
      } catch {
        setVideoError(t.videoNotFound)
      } finally {
        setVideoLoading(false)
      }
    }
    fetchVideo()
  }, [weekNumber, lang, t.videoNotFound])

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
          week_number: weekNumber,
          language: lang,
          worker_name: workerName,
          worker_phone: phoneParam,
          signature_data: signatureData,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Submission failed')
      setSuccess(true)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed. Please try again.'
      setFormError(msg)
      setSubmitting(false)
    }
  }

  const weekLabel = weekNumber === 0
    ? (lang === 'es' ? t.introLabel : 'Introduction')
    : `Week ${weekNumber}`

  if (success) {
    return (
      <div className="app-container">
        <PilotHeader />
        <div className="success-screen">
          <div className="checkmark">
            <svg fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#1A1A1A', marginBottom: '12px' }}>
            {t.successTitle}
          </h2>
          <p style={{ fontSize: '17px', color: '#444', marginBottom: '16px', lineHeight: 1.5 }}>
            {t.successMsg(workerName || 'Worker')}
          </p>
          {weekTitle && (
            <div style={{ background: '#f5f5f5', borderRadius: '8px', padding: '12px 20px', textAlign: 'center' }}>
              <div className="week-badge">{weekLabel}</div>
              <p style={{ fontSize: '15px', fontWeight: '600', color: '#333', margin: '4px 0 0' }}>{weekTitle}</p>
            </div>
          )}
          <p style={{ marginTop: '32px', fontSize: '14px', color: '#999' }}>
            {lang === 'es' ? 'Puede cerrar esta ventana.' : 'You may close this window.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="app-container">
      <PilotHeader />

      {/* Week Info */}
      <div style={{ padding: '16px 20px 0', borderBottom: '1px solid #f0f0f0' }}>
        <div className="week-badge">{weekLabel}</div>
        {weekTitle && (
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#1A1A1A', margin: '4px 0 12px', lineHeight: 1.3 }}>
            {weekTitle}
          </h2>
        )}
      </div>

      {/* Video */}
      {videoLoading && (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: '#666' }}>
          Loading video...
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
            title={weekTitle || 'Safety Training Video'}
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
