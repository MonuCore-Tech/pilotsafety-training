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
}

const copy = {
  en: {
    subtitle: 'SDS Database',
    heading: 'Safety Data Sheets',
    intro:
      'Search the jobsite SDS library by product, manufacturer, or trade. Tap a sheet to open or download the PDF.',
    searchLabel: 'Search',
    searchPlaceholder: 'Product, manufacturer, or trade',
    empty: 'No SDS sheets posted yet. Ask the Superintendent.',
    noMatch: 'No sheets match that search.',
    manufacturer: 'Manufacturer',
    trade: 'Trade / Company',
    hazard: 'Hazard notes',
    open: 'Open SDS PDF',
    count: (n: number) => (n === 1 ? '1 sheet' : `${n} sheets`),
  },
  es: {
    subtitle: 'Base de Datos SDS',
    heading: 'Hojas de Datos de Seguridad',
    intro:
      'Busque en la biblioteca SDS del sitio por producto, fabricante u oficio. Toque una hoja para abrir o descargar el PDF.',
    searchLabel: 'Buscar',
    searchPlaceholder: 'Producto, fabricante u oficio',
    empty: 'Aún no hay hojas SDS publicadas. Consulte al Superintendente.',
    noMatch: 'Ninguna hoja coincide con esa búsqueda.',
    manufacturer: 'Fabricante',
    trade: 'Oficio / Compañía',
    hazard: 'Notas de peligro',
    open: 'Abrir PDF de SDS',
    count: (n: number) => (n === 1 ? '1 hoja' : `${n} hojas`),
  },
}

export default function SdsClient({
  lang,
  items,
}: {
  lang: 'en' | 'es'
  items: SdsListItem[]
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
                  <div className="sds-card-cta">{t.open}</div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
