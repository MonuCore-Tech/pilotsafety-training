'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import PilotHeader from '../components/PilotHeader'
import {
  SUPERINTENDENT_PHONE_DISPLAY,
  SUPERINTENDENT_PHONE_TEL,
} from '@/lib/sds'

export type SdsListItem = {
  id: string
  productName: string
  manufacturer: string | null
  trade: string | null
  hazardNotes: string | null
  url: string
  company: string | null
  pocName: string | null
  pocPhone: string | null
}

export type SdsLibraryItem = {
  id: string
  name: string
  trade: string | null
  url: string
  company: string | null
  pocName: string | null
  pocPhone: string | null
}

const copy = {
  en: {
    subtitle: 'SDS Database',
    heading: 'Safety Data Sheets',
    intro:
      'Search the jobsite SDS library by product, manufacturer, or trade. Tap a sheet to open or download the PDF.',
    librariesHeading: 'Subcontractor SDS Libraries',
    librariesIntro:
      "Open a subcontractor's own SDS library to look up their products.",
    openLibrary: 'Open SDS library',
    searchLabel: 'Search',
    searchPlaceholder: 'Product, manufacturer, or trade',
    empty: 'No SDS sheets posted yet. Ask the Superintendent.',
    noMatch: 'No sheets match that search.',
    manufacturer: 'Manufacturer',
    trade: 'Trade / Company',
    hazard: 'Hazard notes',
    open: 'Open SDS PDF',
    poc: 'SDS contact',
    company: 'Company',
    submitCta: 'Subcontractors: submit an SDS or library',
    count: (n: number) => (n === 1 ? '1 sheet' : `${n} sheets`),
  },
  es: {
    subtitle: 'Base de Datos SDS',
    heading: 'Hojas de Datos de Seguridad',
    intro:
      'Busque en la biblioteca SDS del sitio por producto, fabricante u oficio. Toque una hoja para abrir o descargar el PDF.',
    librariesHeading: 'Bibliotecas SDS de Subcontratistas',
    librariesIntro:
      'Abra la biblioteca SDS de un subcontratista para consultar sus productos.',
    openLibrary: 'Abrir biblioteca SDS',
    searchLabel: 'Buscar',
    searchPlaceholder: 'Producto, fabricante u oficio',
    empty: 'Aún no hay hojas SDS publicadas. Consulte al Superintendente.',
    noMatch: 'Ninguna hoja coincide con esa búsqueda.',
    manufacturer: 'Fabricante',
    trade: 'Oficio / Compañía',
    hazard: 'Notas de peligro',
    open: 'Abrir PDF de SDS',
    poc: 'Contacto SDS',
    company: 'Compañía',
    submitCta: 'Subcontratistas: envíe una hoja SDS o una biblioteca',
    count: (n: number) => (n === 1 ? '1 hoja' : `${n} hojas`),
  },
}


function PocBlock({
  company,
  pocName,
  pocPhone,
  labels,
}: {
  company: string | null
  pocName: string | null
  pocPhone: string | null
  labels: { company: string; poc: string }
}) {
  if (!company && !pocName && !pocPhone) return null
  return (
    <div className="sds-card-poc">
      {company && (
        <div className="sds-card-meta">
          <span className="sds-card-label">{labels.company}</span> {company}
        </div>
      )}
      {(pocName || pocPhone) && (
        <div className="sds-card-meta">
          <span className="sds-card-label">{labels.poc}</span>{' '}
          {[pocName, pocPhone].filter(Boolean).join(' · ')}
        </div>
      )}
    </div>
  )
}

export default function SdsClient({
  lang,
  items,
  libraries,
}: {
  lang: 'en' | 'es'
  items: SdsListItem[]
  libraries: SdsLibraryItem[]
}) {
  const router = useRouter()
  const t = copy[lang]
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => {
      const hay = [
        item.productName,
        item.manufacturer,
        item.trade,
        item.hazardNotes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [items, query])

  function setLang(next: 'en' | 'es') {
    router.replace(next === 'es' ? '/sds?lang=es' : '/sds')
  }

  return (
    <div className="app-container">
      <PilotHeader subtitle={t.subtitle} />

      <div style={{ padding: '20px 20px 32px' }}>
        <div className="lang-toggle" style={{ marginBottom: '20px' }}>
          <button
            type="button"
            className={`lang-btn ${lang === 'en' ? 'active' : 'inactive'}`}
            onClick={() => setLang('en')}
          >
            English
          </button>
          <button
            type="button"
            className={`lang-btn ${lang === 'es' ? 'active' : 'inactive'}`}
            onClick={() => setLang('es')}
          >
            Español
          </button>
        </div>

        <h1
          style={{
            fontSize: '22px',
            fontWeight: 800,
            color: '#1A1A1A',
            marginBottom: '8px',
            lineHeight: 1.3,
          }}
        >
          {t.heading}
        </h1>
        <p style={{ fontSize: '15px', color: '#444', lineHeight: 1.5, marginBottom: '20px' }}>
          {t.intro}
        </p>

        {libraries.length > 0 && (
          <section className="sds-libraries" aria-labelledby="sds-libraries-heading">
            <h2 id="sds-libraries-heading" className="sds-section-heading">
              {t.librariesHeading}
            </h2>
            <p className="sds-section-intro">{t.librariesIntro}</p>
            <ul className="sds-list">
              {libraries.map((lib) => (
                <li key={lib.id}>
                  <a
                    className="sds-card"
                    href={lib.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <div className="sds-card-name">{lib.name}</div>
                    {lib.trade && (
                      <div className="sds-card-meta">
                        <span className="sds-card-label">{t.trade}</span> {lib.trade}
                      </div>
                    )}
                    <PocBlock company={lib.company} pocName={lib.pocName} pocPhone={lib.pocPhone} labels={t} />
                    <div className="sds-card-cta">{t.openLibrary}</div>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {items.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <label htmlFor="sds-search">{t.searchLabel}</label>
            <input
              id="sds-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              autoComplete="off"
              enterKeyHint="search"
            />
            <div style={{ fontSize: '13px', color: '#666', marginTop: '8px' }}>
              {t.count(filtered.length)}
            </div>
          </div>
        )}

        {items.length === 0 ? (
          <div className="sds-empty">
            <p style={{ fontSize: '17px', fontWeight: 700, color: '#1A1A1A', marginBottom: '12px', lineHeight: 1.4 }}>
              {t.empty}
            </p>
            <a className="sds-phone" href={`tel:${SUPERINTENDENT_PHONE_TEL}`}>
              {SUPERINTENDENT_PHONE_DISPLAY}
            </a>
          </div>
        ) : filtered.length === 0 ? (
          <div className="sds-empty">
            <p style={{ fontSize: '16px', fontWeight: 600, color: '#444', margin: 0 }}>
              {t.noMatch}
            </p>
          </div>
        ) : (
          <ul className="sds-list">
            {filtered.map((item) => (
              <li key={item.id}>
                <a className="sds-card" href={item.url} target="_blank" rel="noopener noreferrer">
                  <div className="sds-card-name">{item.productName}</div>
                  {item.manufacturer && (
                    <div className="sds-card-meta">
                      <span className="sds-card-label">{t.manufacturer}</span> {item.manufacturer}
                    </div>
                  )}
                  {item.trade && (
                    <div className="sds-card-meta">
                      <span className="sds-card-label">{t.trade}</span> {item.trade}
                    </div>
                  )}
                  {item.hazardNotes && (
                    <div className="sds-card-meta">
                      <span className="sds-card-label">{t.hazard}</span> {item.hazardNotes}
                    </div>
                  )}
                  <PocBlock company={item.company} pocName={item.pocName} pocPhone={item.pocPhone} labels={t} />
                  <div className="sds-card-cta">{t.open}</div>
                </a>
              </li>
            ))}
          </ul>
        )}

        <p className="sds-submit-link-wrap">
          <a className="sds-submit-link" href={lang === 'es' ? '/sds/submit?lang=es' : '/sds/submit'}>
            {t.submitCta}
          </a>
        </p>
      </div>
    </div>
  )
}
