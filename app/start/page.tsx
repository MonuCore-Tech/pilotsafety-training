'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import PilotHeader from '../components/PilotHeader'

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

  const t = labels[lang]

  function formatPhone(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 10)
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
    if (!firstName.trim() || !lastName.trim() || rawPhone.length < 10) {
      setError(t.required)
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim(), company: company.trim() || null, phone: rawPhone, language: lang }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Enrollment failed')

      const fullName = encodeURIComponent(`${firstName.trim()} ${lastName.trim()}`)
      router.push(`/intro?lang=${lang}&name=${fullName}&phone=${rawPhone}`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(msg)
      setLoading(false)
    }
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
