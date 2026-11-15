'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import PilotHeader from '../../components/PilotHeader'
import { MAX_SDS_BYTES, MAX_SDS_FILES, isPdfFile } from '@/lib/sds'

const copy = {
  en: {
    subtitle: 'Submit SDS',
    heading: 'Submit an SDS or library',
    intro:
      'Subcontractors can send Safety Data Sheets or a link to their SDS library for Pilot #1357 | Plant City, Florida. The Superintendent will review it before it appears on the jobsite SDS page.',
    company: 'Company name',
    trade: 'Trade (optional)',
    pocName: 'SDS contact name',
    pocPhone: 'SDS contact phone',
    pocEmail: 'SDS contact email',
    files: 'SDS PDFs (optional if you provide a library link)',
    filesHelp: 'PDF only, up to 20 MB each, 10 files max. Add an optional product name for each file.',
    productName: 'Product name (optional)',
    libraryUrl: 'SDS library / link URL (optional if you upload PDFs)',
    libraryHelp: 'Must start with https://',
    notes: 'Notes (optional)',
    submit: 'Submit for review',
    submitting: 'Submitting…',
    needOne: 'Upload at least one SDS PDF or provide a library link.',
    pdfOnly: 'Only PDF files are accepted.',
    tooBig: 'Each PDF must be 20 MB or smaller.',
    tooMany: 'You can upload at most 10 PDFs.',
  },
  es: {
    subtitle: 'Enviar SDS',
    heading: 'Envíe una hoja SDS o una biblioteca',
    intro:
      'Los subcontratistas pueden enviar Hojas de Datos de Seguridad o el enlace a su biblioteca SDS para Pilot #1357 | Plant City, Florida. El Superintendente las revisará antes de que aparezcan en la página SDS del sitio.',
    company: 'Nombre de la compañía',
    trade: 'Oficio (opcional)',
    pocName: 'Nombre del contacto SDS',
    pocPhone: 'Teléfono del contacto SDS',
    pocEmail: 'Correo del contacto SDS',
    files: 'PDFs de SDS (opcional si proporciona un enlace de biblioteca)',
    filesHelp: 'Solo PDF, hasta 20 MB cada uno, máximo 10 archivos. Agregue un nombre de producto opcional para cada archivo.',
    productName: 'Nombre del producto (opcional)',
    libraryUrl: 'URL de la biblioteca SDS (opcional si carga PDFs)',
    libraryHelp: 'Debe comenzar con https://',
    notes: 'Notas (opcional)',
    submit: 'Enviar para revisión',
    submitting: 'Enviando…',
    needOne: 'Cargue al menos un PDF de SDS o proporcione un enlace de biblioteca.',
    pdfOnly: 'Solo se aceptan archivos PDF.',
    tooBig: 'Cada PDF debe ser de 20 MB o menos.',
    tooMany: 'Puede cargar un máximo de 10 PDFs.',
  },
}

type FileRow = { file: File; productName: string }

export default function SubmitClient({ lang }: { lang: 'en' | 'es' }) {
  const router = useRouter()
  const t = copy[lang]
  const [company, setCompany] = useState('')
  const [trade, setTrade] = useState('')
  const [pocName, setPocName] = useState('')
  const [pocPhone, setPocPhone] = useState('')
  const [pocEmail, setPocEmail] = useState('')
  const [libraryUrl, setLibraryUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [fileRows, setFileRows] = useState<FileRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const thankYou = useMemo(
    () => (lang === 'es' ? '/sds/submit/thankyou?lang=es' : '/sds/submit/thankyou'),
    [lang]
  )

  function onFilesPicked(list: FileList | null) {
    if (!list) return
    const next = [...fileRows]
    for (const file of Array.from(list)) {
      next.push({ file, productName: '' })
    }
    if (next.length > MAX_SDS_FILES) {
      setError(t.tooMany)
      setFileRows(next.slice(0, MAX_SDS_FILES))
      return
    }
    setError(null)
    setFileRows(next)
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!fileRows.length && !libraryUrl.trim()) {
      setError(t.needOne)
      return
    }
    for (const row of fileRows) {
      if (!isPdfFile(row.file)) {
        setError(t.pdfOnly)
        return
      }
      if (row.file.size > MAX_SDS_BYTES) {
        setError(t.tooBig)
        return
      }
    }

    setBusy(true)
    try {
      const initRes = await fetch('/api/sds/submit/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_name: company,
          trade,
          poc_name: pocName,
          poc_phone: pocPhone,
          poc_email: pocEmail,
          library_url: libraryUrl,
          notes,
          website: honeypot,
          files: fileRows.map((row) => ({
            name: row.file.name,
            size: row.file.size,
            type: row.file.type,
            product_name: row.productName,
          })),
        }),
      })
      const initJson = await initRes.json().catch(() => ({}))
      if (!initRes.ok) {
        setError(initJson.error || `Submit failed (${initRes.status})`)
        return
      }
      if (initJson.thankYou && !initJson.uploads) {
        router.push(thankYou)
        return
      }

      const uploads = initJson.uploads as { signedUrl: string; path: string; token: string }[]
      for (let i = 0; i < uploads.length; i++) {
        const put = await fetch(uploads[i].signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/pdf' },
          body: fileRows[i].file,
        })
        if (!put.ok) {
          setError('File upload failed. Please try again.')
          return
        }
      }

      const completeRes = await fetch('/api/sds/submit/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submission_id: initJson.submissionId,
          complete_token: initJson.completeToken,
        }),
      })
      const completeJson = await completeRes.json().catch(() => ({}))
      if (!completeRes.ok) {
        setError(completeJson.error || 'Could not finish submission.')
        return
      }
      router.push(thankYou)
    } catch {
      setError('Submit failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app-container">
      <PilotHeader subtitle={t.subtitle} />
      <div style={{ padding: '20px 20px 32px' }}>
        <div className="lang-toggle" style={{ marginBottom: '20px' }}>
          <button
            type="button"
            className={`lang-btn ${lang === 'en' ? 'active' : 'inactive'}`}
            onClick={() => router.replace('/sds/submit')}
          >
            English
          </button>
          <button
            type="button"
            className={`lang-btn ${lang === 'es' ? 'active' : 'inactive'}`}
            onClick={() => router.replace('/sds/submit?lang=es')}
          >
            Español
          </button>
        </div>

        <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px', lineHeight: 1.3 }}>
          {t.heading}
        </h1>
        <p style={{ fontSize: '15px', color: '#444', lineHeight: 1.5, marginBottom: '20px' }}>
          {t.intro}
        </p>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="sds-hp" aria-hidden="true">
            <label htmlFor="website">Website</label>
            <input
              id="website"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="company_name">{t.company}</label>
            <input id="company_name" name="company_name" type="text" required autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div>
            <label htmlFor="trade">{t.trade}</label>
            <input id="trade" name="trade" type="text" value={trade} onChange={(e) => setTrade(e.target.value)} />
          </div>
          <div>
            <label htmlFor="poc_name">{t.pocName}</label>
            <input id="poc_name" name="poc_name" type="text" required autoComplete="name" value={pocName} onChange={(e) => setPocName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="poc_phone">{t.pocPhone}</label>
            <input id="poc_phone" name="poc_phone" type="tel" required autoComplete="tel" inputMode="tel" value={pocPhone} onChange={(e) => setPocPhone(e.target.value)} />
          </div>
          <div>
            <label htmlFor="poc_email">{t.pocEmail}</label>
            <input id="poc_email" name="poc_email" type="email" required autoComplete="email" value={pocEmail} onChange={(e) => setPocEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="sds_files">{t.files}</label>
            <p style={{ fontSize: '13px', color: '#666', margin: '0 0 8px', lineHeight: 1.4 }}>{t.filesHelp}</p>
            <input
              id="sds_files"
              name="sds_files"
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={(e) => onFilesPicked(e.target.files)}
            />
            {fileRows.length > 0 && (
              <ul className="sds-file-rows">
                {fileRows.map((row, i) => (
                  <li key={`${row.file.name}-${i}`}>
                    <div className="sds-file-name">{row.file.name}</div>
                    <label htmlFor={`product-${i}`}>{t.productName}</label>
                    <input
                      id={`product-${i}`}
                      type="text"
                      value={row.productName}
                      onChange={(e) => {
                        const next = [...fileRows]
                        next[i] = { ...next[i], productName: e.target.value }
                        setFileRows(next)
                      }}
                    />
                    <button
                      type="button"
                      className="sds-remove-file"
                      onClick={() => setFileRows(fileRows.filter((_, j) => j !== i))}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <label htmlFor="library_url">{t.libraryUrl}</label>
            <p style={{ fontSize: '13px', color: '#666', margin: '0 0 8px' }}>{t.libraryHelp}</p>
            <input id="library_url" name="library_url" type="url" inputMode="url" placeholder="https://" value={libraryUrl} onChange={(e) => setLibraryUrl(e.target.value)} />
          </div>
          <div>
            <label htmlFor="notes">{t.notes}</label>
            <textarea id="notes" name="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error && <div className="error-banner">{error}</div>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t.submitting : t.submit}
          </button>
        </form>
      </div>
    </div>
  )
}
