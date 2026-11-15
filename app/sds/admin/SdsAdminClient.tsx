'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import SdsAdminForm from './SdsAdminForm'

type PendingFile = {
  id: string
  product_name: string | null
  original_filename: string
  file_size: number | null
}

type PendingSubmission = {
  id: string
  company_name: string
  trade: string | null
  poc_name: string
  poc_phone: string
  poc_email: string
  library_url: string | null
  notes: string | null
  created_at: string
  sds_submission_files: PendingFile[] | null
}

type PublishedDocument = {
  id: string
  product_name: string
  manufacturer: string | null
  trade: string | null
  company: string | null
  poc_name: string | null
  poc_phone: string | null
}

type PublishedLibrary = {
  id: string
  name: string
  company: string | null
  trade: string | null
  url: string
  poc_name: string | null
  poc_phone: string | null
}

export default function SdsAdminClient({
  token,
  pending,
  documents,
  libraries,
}: {
  token: string
  pending: PendingSubmission[]
  documents: PublishedDocument[]
  libraries: PublishedLibrary[]
}) {
  const router = useRouter()
  const [status, setStatus] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function run(id: string, action: string, okMessage: string) {
    setBusyId(id)
    setStatus(null)
    try {
      const res = await fetch('/api/sds/admin/review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-sds-admin-token': token,
        },
        body: JSON.stringify({ id, action }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus(json.error || `Action failed (${res.status})`)
        return
      }
      setStatus(okMessage)
      router.refresh()
    } catch {
      setStatus('Action failed. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div style={{ padding: '24px 20px 0' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>
          Posted on /sds
        </h1>
        <p style={{ fontSize: '15px', color: '#444', marginBottom: '16px', lineHeight: 1.5 }}>
          Remove takes an entry off the public page. The file or link is kept, not deleted.
        </p>

        <h2 className="sds-section-heading">PDFs</h2>
        {documents.length === 0 ? (
          <p style={{ fontSize: '15px', color: '#444', marginBottom: '16px' }}>No PDFs posted.</p>
        ) : (
          <ul className="sds-list" style={{ marginBottom: '24px' }}>
            {documents.map((doc) => (
              <li key={doc.id} className="sds-card" style={{ cursor: 'default' }}>
                <div className="sds-card-name">{doc.product_name}</div>
                {doc.company && (
                  <div className="sds-card-meta"><span className="sds-card-label">Company</span> {doc.company}</div>
                )}
                {(doc.poc_name || doc.poc_phone) && (
                  <div className="sds-card-meta">
                    <span className="sds-card-label">SDS contact</span>{' '}
                    {[doc.poc_name, doc.poc_phone].filter(Boolean).join(' · ')}
                  </div>
                )}
                <div className="sds-admin-actions">
                  <button
                    type="button"
                    className="sds-reject-btn"
                    disabled={busyId === doc.id}
                    onClick={() => run(doc.id, 'remove-document', `Removed ${doc.product_name} from /sds`)}
                  >
                    {busyId === doc.id ? 'Working…' : 'Remove from /sds'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <h2 className="sds-section-heading">Libraries</h2>
        {libraries.length === 0 ? (
          <p style={{ fontSize: '15px', color: '#444', marginBottom: '16px' }}>No libraries posted.</p>
        ) : (
          <ul className="sds-list" style={{ marginBottom: '24px' }}>
            {libraries.map((lib) => (
              <li key={lib.id} className="sds-card" style={{ cursor: 'default' }}>
                <div className="sds-card-name">{lib.name}</div>
                {lib.url && (
                  <div className="sds-card-meta">
                    <span className="sds-card-label">URL</span>{' '}
                    <a href={lib.url} target="_blank" rel="noopener noreferrer">{lib.url}</a>
                  </div>
                )}
                {(lib.poc_name || lib.poc_phone) && (
                  <div className="sds-card-meta">
                    <span className="sds-card-label">SDS contact</span>{' '}
                    {[lib.poc_name, lib.poc_phone].filter(Boolean).join(' · ')}
                  </div>
                )}
                <div className="sds-admin-actions">
                  <button
                    type="button"
                    className="sds-reject-btn"
                    disabled={busyId === lib.id}
                    onClick={() => run(lib.id, 'remove-library', `Removed ${lib.name} from /sds`)}
                  >
                    {busyId === lib.id ? 'Working…' : 'Remove from /sds'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {pending.length > 0 && (
          <>
            <h2 className="sds-section-heading">Leftover pending reviews</h2>
            <ul className="sds-list" style={{ marginBottom: '8px' }}>
              {pending.map((sub) => (
                <li key={sub.id} className="sds-card" style={{ cursor: 'default' }}>
                  <div className="sds-card-name">{sub.company_name}</div>
                  {sub.trade && <div className="sds-card-meta"><span className="sds-card-label">Trade</span> {sub.trade}</div>}
                  <div className="sds-card-meta">
                    <span className="sds-card-label">SDS contact</span> {sub.poc_name} · {sub.poc_phone} · {sub.poc_email}
                  </div>
                  {sub.library_url && (
                    <div className="sds-card-meta">
                      <span className="sds-card-label">Library</span>{' '}
                      <a href={sub.library_url} target="_blank" rel="noopener noreferrer">{sub.library_url}</a>
                    </div>
                  )}
                  <div className="sds-admin-actions">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busyId === sub.id}
                      onClick={() => run(sub.id, 'approve', `Approved ${sub.company_name}`)}
                    >
                      {busyId === sub.id ? 'Working…' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      className="sds-reject-btn"
                      disabled={busyId === sub.id}
                      onClick={() => run(sub.id, 'reject', `Rejected ${sub.company_name}`)}
                    >
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {status && <p style={{ fontWeight: 600, marginTop: '12px' }}>{status}</p>}
      </div>
      <SdsAdminForm token={token} />
    </div>
  )
}
