'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import PilotHeader from '../components/PilotHeader'
import { SMS_CONSENT_TEXT } from '@/lib/sms-consent'

const labels = {
  en: {
    heading: 'Pilot Flying J Safety Training',
    subheading: 'Construction Worker Enrollment',
    langLabel: 'Select Language / Seleccionar Idioma',
    firstNameLabel: 'First Name',
    lastNameLabel: 'Last Name',
    companyLabel: 'Company (Optional)',
    phoneLabel: 'Phone Number',
    firstNamePlaceholder: 'Enter first name',
    lastNamePlaceholder: 'Enter last name',
    companyPlaceholder: 'Employer / contractor',
    phonePlaceholder: '(865) 123-4567',
    submitBtn: 'Start Safety Training',
    submitting: 'Enrolling...',
    required: 'Please fill in all fields.',
    invalidPhone: 'Please enter a valid 10-digit US phone number.',
    smsBlockedTitle: 'One more step to get your texts',
    smsBlockedBody:
      'This phone number previously opted out of our text messages, so your weekly safety videos cannot be delivered yet. To fix it, send the word START in a text to (865) 432-0930.',
    smsBlockedContinue: 'Continue',
    smsConsentOptional: 'Optional. Your safety training does not depend on this.',
  },
  es: {
    heading: 'Entrenamiento de Seguridad Pilot Flying J',
    subheading: 'Inscripción de Trabajadores de Construcción',
    langLabel: 'Select Language / Seleccionar Idioma',
    firstNameLabel: 'Nombre',
    lastNameLabel: 'Apellido',
    companyLabel: 'Empresa (Opcional)',
    phoneLabel: 'Número de Teléfono',
    firstNamePlaceholder: 'Ingrese su nombre',
    lastNamePlaceholder: 'Ingrese su apellido',
    companyPlaceholder: 'Empleador / contratista',
    phonePlaceholder: '(865) 123-4567',
    submitBtn: 'Comenzar Entrenamiento de Seguridad',
    submitting: 'Inscribiendo...',
    required: 'Por favor complete todos los campos.',
    invalidPhone: 'Por favor ingrese un número de teléfono válido de 10 dígitos.',
    smsBlockedTitle: 'Un paso más para recibir sus mensajes',
    smsBlockedBody:
      'Este número de teléfono canceló previamente nuestros mensajes de texto, por lo que sus videos semanales de seguridad aún no pueden llegar. Para arreglarlo, envíe la palabra START en un mensaje de texto al (865) 432-0930.',
    smsBlockedContinue: 'Continuar',
    smsConsentOptional: 'Opcional. Su capacitación de seguridad no depende de esto.',
  },
}

export default function StartPage() {
  const router = useRouter()
  const [lang, setLang] = useState<'en' | 'es'>('en')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [company, setCompany] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [blockedNextUrl, setBlockedNextUrl] = useState('')
  // Unchecked by default and never required — see SMS_CONSENT_TEXT.
  const [smsConsent, setSmsConsent] = useState(false)

  const t = labels[lang]

  function formatPhone(value: string) {
    // Drop a leading country-code 1 so "1-865-123-4567" doesn't eat the last digit
    const digits = value.replace(/\D/g, '').replace(/^1/, '').slice(0, 10)
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  }

  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    setPhone(formatPhone(e.target.value))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    const rawPhone = phone.replace(/\D/g, '')
    if (!firstName.trim() || !lastName.trim() || !rawPhone) {
      setError(t.required)
      return
    }
    if (rawPhone.length !== 10 || !/^[2-9]/.test(rawPhone)) {
      setError(t.invalidPhone)
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim(), company: company.trim() || null, phone: rawPhone, language: lang, smsConsent }),
      })

      const data = await res.json()
      if (!res.ok) {
        if (data.error === 'invalid_phone') throw new Error(t.invalidPhone)
        throw new Error(data.error || 'Enrollment failed')
      }

      const fullName = encodeURIComponent(`${firstName.trim()} ${lastName.trim()}`)
      const nextUrl = `/intro?lang=${lang}&name=${fullName}&phone=${rawPhone}`
      if (data.smsBlocked) {
        // Their number has an SMS block in GHL (texted STOP, or carrier
        // block) — enrollment succeeded, but texts won't arrive until they
        // opt back in. Show the START notice before continuing.
        setBlockedNextUrl(nextUrl)
        setLoading(false)
        return
      }
      router.push(nextUrl)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(msg)
      setLoading(false)
    }
  }

  if (blockedNextUrl) {
    return (
      <div className="app-container">
        <PilotHeader />
        <div style={{ padding: '24px 20px' }}>
          <h1 style={{ fontSize: '22px', fontWeight: '800', color: '#1A1A1A', marginBottom: '16px', lineHeight: 1.3 }}>
            ⚠️ {t.smsBlockedTitle}
          </h1>
          <p style={{ fontSize: '16px', color: '#333', lineHeight: 1.5, marginBottom: '12px' }}>
            {t.smsBlockedBody}
          </p>
          <p style={{ fontSize: '20px', fontWeight: '800', color: '#1A1A1A', marginBottom: '24px' }}>
            📱 START → (865) 432-0930
          </p>
          <button type="button" className="btn-primary" onClick={() => router.push(blockedNextUrl)}>
            {t.smsBlockedContinue}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-container">
      <PilotHeader />
      <div style={{ padding: '24px 20px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: '800', color: '#1A1A1A', marginBottom: '4px', lineHeight: 1.3 }}>
          {t.heading}
        </h1>
        <p style={{ fontSize: '15px', color: '#666', marginBottom: '24px' }}>{t.subheading}</p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Language Toggle */}
          <div>
            <label style={{ marginBottom: '8px' }}>{t.langLabel}</label>
            <div className="lang-toggle">
              <button
                type="button"
                className={`lang-btn ${lang === 'en' ? 'active' : 'inactive'}`}
                onClick={() => setLang('en')}
              >
                🇺🇸 English
              </button>
              <button
                type="button"
                className={`lang-btn ${lang === 'es' ? 'active' : 'inactive'}`}
                onClick={() => setLang('es')}
              >
                🇲🇽 Español
              </button>
            </div>
          </div>

          {/* First Name */}
          <div>
            <label htmlFor="firstName">{t.firstNameLabel}</label>
            <input
              id="firstName"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={t.firstNamePlaceholder}
              autoComplete="given-name"
              autoCapitalize="words"
            />
          </div>

          {/* Last Name */}
          <div>
            <label htmlFor="lastName">{t.lastNameLabel}</label>
            <input
              id="lastName"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={t.lastNamePlaceholder}
              autoComplete="family-name"
              autoCapitalize="words"
            />
          </div>

          {/* Company (optional) */}
          <div>
            <label htmlFor="company">{t.companyLabel}</label>
            <input
              id="company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={t.companyPlaceholder}
              autoComplete="organization"
              autoCapitalize="words"
            />
          </div>

          {/* Phone */}
          <div>
            <label htmlFor="phone">{t.phoneLabel}</label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={handlePhoneChange}
              placeholder={t.phonePlaceholder}
              autoComplete="tel"
              inputMode="numeric"
            />
          </div>

          {/* SMS consent. Unchecked by default, never required, and placed
              directly under the phone field so the permission sits with the
              number it applies to — this is the call to action carrier
              reviewers look for. */}
          <div
            style={{
              border: '1px solid #E5E5E5',
              background: '#FAFAFA',
              borderRadius: 8,
              padding: 12,
            }}
          >
            <label
              htmlFor="sms-consent"
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
                cursor: 'pointer',
                fontWeight: 400,
                textTransform: 'none',
                letterSpacing: 0,
                marginBottom: 0,
              }}
            >
              <input
                id="sms-consent"
                type="checkbox"
                checked={smsConsent}
                onChange={(e) => setSmsConsent(e.target.checked)}
                style={{
                  marginTop: 3,
                  width: 18,
                  height: 18,
                  flexShrink: 0,
                  accentColor: '#CC0000',
                }}
              />
              <span style={{ fontSize: 13, color: '#1A1A1A', lineHeight: 1.45, fontWeight: 400 }}>
                {SMS_CONSENT_TEXT[lang]}
              </span>
            </label>
            <p style={{ margin: '8px 0 0 30px', fontSize: 13, fontWeight: 600, color: '#1A1A1A' }}>
              {t.smsConsentOptional}
            </p>
          </div>

          {error && (
            <div className="error-banner">{error}</div>
          )}

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? t.submitting : t.submitBtn}
          </button>
        </form>
      </div>
    </div>
  )
}
