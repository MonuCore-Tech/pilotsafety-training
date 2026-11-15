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

export default function SdsAdminClient({
  token,
  pending,
}: {
  token: string
  pending: PendingSubmission[]
}) {
  const router = useRouter()
  const [status, setStatus] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function review(id: string, action: 'approve' | 'reject') {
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
        setStatus(json.error || `Review failed (${res.status})`)
        return
      }
      setStatus(action === 'approve' ? `Approved ${id}` : `Rejected ${id}`)
      router.refresh()
    } catch {
      setStatus('Review failed. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div style={{ padding: '24px 20px 0' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>
          Pending submissions
        </h1>
        {pending.length === 0 ? (
          <p style={{ fontSize: '15px', color: '#444', marginBottom: '8px' }}>
            No submissions waiting for review.
          </p>
        ) : (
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
                {(sub.sds_submission_files || []).map((file) => (
                  <div key={file.id} className="sds-card-meta">
                    <span className="sds-card-label">PDF</span>{' '}
                    {file.product_name ? `${file.product_name} — ` : ''}
                    {file.original_filename}
                  </div>
                ))}
                {sub.notes && <div className="sds-card-meta"><span className="sds-card-label">Notes</span> {sub.notes}</div>}
                <div className="sds-admin-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={busyId === sub.id}
                    onClick={() => review(sub.id, 'approve')}
                  >
                    {busyId === sub.id ? 'Working…' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    className="sds-reject-btn"
                    disabled={busyId === sub.id}
                    onClick={() => review(sub.id, 'reject')}
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {status && <p style={{ fontWeight: 600, marginTop: '12px' }}>{status}</p>}
      </div>
      <SdsAdminForm token={token} />
    </div>
  )
}
